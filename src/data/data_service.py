import boto3
import json
import uuid
import tempfile
import zipfile
import gzip
from io import BytesIO
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
from typing import Dict, List, Iterator, Any, Optional
from sqlmodel import Session
from deltalake.writer import write_deltalake
from deltalake import DeltaTable
import pandas as pd
import pyarrow as pa
import pyarrow.parquet as pq
import pyarrow.compute as pc
from src.config import Config
from src.user.user_model import User
from src.data_v2.data_v2_model import PipelineRun
from src.annotator.annotator_model import PipelineRunAnnotatorUpdates
from src.annotator.annotator_service import save_pipeline_annotator
from src.annotationTemplate.annotationTemplate_model import AnnotationTemplate
from src.user.user_service import UserService
from src.deltalake.deltalake_model import filterPayload
from src.data.data_schema import PipelineDataResponse, PipelineStatsResponse, AuditTrailEditEntry
from fastapi import HTTPException, UploadFile
from pydantic import ValidationError
import logging
from uuid import UUID

logger = logging.getLogger(__name__)

class DataService:
    """
    Service for handling data uploads and processing with optimizations for large files.
    """
    
    # Configuration for chunk processing
    MAX_FILE_SIZE_MB = 100  # Maximum file size before chunking (in MB)
    MAX_ROWS_PER_PARQUET = 100_000  # Maximum rows per parquet file for Delta Lake

    def __init__(self, session: Session, current_user: User):
        self.session = session
        self.current_user = current_user
        
        # MinIO configuration (reusing from DeltalakeService)
        self.minio_config = {
            "aws_access_key_id": Config.MINIO_ACCESS_KEY,
            "aws_secret_access_key": Config.MINIO_SECRET_KEY,
            "endpoint_url": Config.MINIO_ENDPOINT_URL,
            "region_name": "us-east-1"
        }
        
        self.minio_delta_config = {
            "AWS_ACCESS_KEY_ID": Config.MINIO_ACCESS_KEY,
            "AWS_SECRET_ACCESS_KEY": Config.MINIO_SECRET_KEY,
            "AWS_REGION": "us-east-1",
            "AWS_ENDPOINT_URL": Config.MINIO_ENDPOINT_URL,
            "AWS_ALLOW_HTTP": "true"
        }
        
        self.s3 = boto3.client("s3", **self.minio_config)
        self.bucket_name = Config.DELTA_TABLE_BUCKET
        self.delta_path = Config.DELTA_TABLE_BASE_PATH
        
    def _ensure_bucket_exists(self):
        """Ensure the MinIO bucket exists."""
        try:
            self.s3.head_bucket(Bucket=self.bucket_name)
        except:
            self.s3.create_bucket(Bucket=self.bucket_name)
    
    def _get_default_template(self, modality: str) -> Optional[AnnotationTemplate]:
        """
        Get the default annotation template for the given modality.
        """
        try:
            template = self.session.query(AnnotationTemplate).filter(
                AnnotationTemplate.is_default == True,
                AnnotationTemplate.modality == modality
            ).first()
            
            if not template:
                logger.warning(f"No default template found for modality: {modality}")
                return None
                
            return template
        except Exception as e:
            logger.error(f"Error getting default template for modality {modality}: {e}")
            return None
            
    def _chunk_file_by_size(self, file_path: Path) -> Iterator[Path]:
        """
        Chunk a compressed file by size (100MB chunks) rather than by rows.
        Returns iterator of temporary file paths for each chunk.
        """
        max_size_bytes = self.MAX_FILE_SIZE_MB * 1024 * 1024  # Convert MB to bytes
        file_size = file_path.stat().st_size
        
        # If file is smaller than max size, return the original file
        if file_size <= max_size_bytes:
            yield file_path
            return
            
        # Determine if file is gzipped
        is_gzipped = file_path.suffix.lower() == '.gz' or file_path.name.endswith('.json.gz')
        
        try:
            with tempfile.TemporaryDirectory() as chunk_tmpdir:
                chunk_path = Path(chunk_tmpdir)
                chunk_num = 0
                current_chunk_size = 0
                
                # Open file with appropriate handler
                if is_gzipped:
                    f = gzip.open(file_path, 'rt', encoding='utf-8')
                else:
                    f = open(file_path, 'r', encoding='utf-8')
                
                try:
                    # Read the file and estimate chunk sizes
                    first_char = f.read(1)
                    f.seek(0)
                    
                    if first_char == '[':
                        # JSON array format
                        data = json.load(f)
                        if isinstance(data, list):
                            # Estimate bytes per record
                            if len(data) > 0:
                                sample_size = min(100, len(data))
                                sample_json = json.dumps(data[:sample_size])
                                bytes_per_record = len(sample_json.encode('utf-8')) / sample_size
                                records_per_chunk = max(1, int(max_size_bytes / bytes_per_record))
                                
                                # Create chunks
                                for i in range(0, len(data), records_per_chunk):
                                    chunk_data = data[i:i + records_per_chunk]
                                    chunk_file = chunk_path / f"chunk_{chunk_num}.json"
                                    
                                    with open(chunk_file, 'w', encoding='utf-8') as cf:
                                        json.dump(chunk_data, cf)
                                    
                                    yield chunk_file
                                    chunk_num += 1
                            else:
                                # Empty array, just yield original
                                yield file_path
                        else:
                            # Single object, yield original
                            yield file_path
                    else:
                        # Newline-delimited JSON - chunk by estimated size
                        f.seek(0)
                        current_chunk_file = None
                        current_chunk_writer = None
                        
                        try:
                            for line in f:
                                line = line.strip()
                                if line:
                                    line_size = len(line.encode('utf-8'))
                                    
                                    # Start new chunk if needed
                                    if current_chunk_size + line_size > max_size_bytes or current_chunk_writer is None:
                                        # Close previous chunk
                                        if current_chunk_writer:
                                            current_chunk_writer.close()
                                            yield current_chunk_file
                                        
                                        # Start new chunk
                                        current_chunk_file = chunk_path / f"chunk_{chunk_num}.json"
                                        current_chunk_writer = open(current_chunk_file, 'w', encoding='utf-8')
                                        current_chunk_size = 0
                                        chunk_num += 1
                                    
                                    # Write line to current chunk
                                    current_chunk_writer.write(line + '\n')
                                    current_chunk_size += line_size
                            
                            # Close final chunk
                            if current_chunk_writer:
                                current_chunk_writer.close()
                                if current_chunk_size > 0:
                                    yield current_chunk_file
                        
                        finally:
                            if current_chunk_writer:
                                current_chunk_writer.close()
                                
                finally:
                    f.close()
                    
        except Exception as e:
            logger.error(f"Error chunking file by size: {e}")
            # Fallback to original file
            yield file_path
    
    def _parse_json_stream(self, file_path: Path) -> List[Dict]:
        """
        Parse JSON file and return all records.
        Supports both regular and gzip-compressed JSON files.
        Returns all records from the file.
        """
        try:
            # Determine if file is gzipped
            is_gzipped = file_path.suffix.lower() == '.gz' or file_path.name.endswith('.json.gz')
            
            # Open file with appropriate handler
            if is_gzipped:
                f = gzip.open(file_path, 'rt', encoding='utf-8')
            else:
                f = open(file_path, 'r', encoding='utf-8')
            
            try:
                # First, try to determine if it's a JSON array or newline-delimited JSON
                first_char = f.read(1)
                f.seek(0)
                
                if first_char == '[':
                    # JSON array format - parse entire file
                    try:
                        data = json.load(f)
                        if isinstance(data, list):
                            return data
                        else:
                            # Single object, wrap in list
                            return [data]
                    except json.JSONDecodeError as e:
                        logger.error(f"Invalid JSON format: {e}")
                        raise HTTPException(status_code=400, detail="Invalid JSON array format")
                else:
                    # Assume newline-delimited JSON
                    records = []
                    for line in f:
                        line = line.strip()
                        if line:
                            try:
                                record = json.loads(line)
                                records.append(record)
                            except json.JSONDecodeError as e:
                                logger.warning(f"Skipping invalid JSON line: {e}")
                    
                    return records
                        
            finally:
                f.close()
                
        except Exception as e:
            logger.error(f"Error parsing JSON file: {e}")
            raise HTTPException(status_code=400, detail=f"Error parsing JSON file: {str(e)}")
    
    def _prepare_dataframe(
        self, 
        records: List[Dict], 
        data_type: str, 
        run_id: str, 
        modality: str,
        template: Optional[AnnotationTemplate],
        pipeline_run_id: str
    ) -> pd.DataFrame:
        """
        Prepare a DataFrame from records with necessary metadata columns and template fields.
        """
        df = pd.DataFrame(records)

        # Initialize UserService for assignee transformations
        user_service = UserService(self.session)
        
        # Transform assignee field if present
        if 'assignee' in df.columns:
            def transform_assignee(username):
                if pd.isna(username) or username == '' or username is None:
                    return None
                try:
                    user = user_service.get_user_by_username(str(username).strip())
                    return str(user.id) if user else None
                except Exception as e:
                    logger.warning(f"Failed to find user for username '{username}': {e}")
                    return None
            
            df['dot_assignee'] = df['assignee'].apply(transform_assignee)
        else:
            df['dot_assignee'] = None
        
        # Set default status - 'not_started' if assignee is set, None otherwise
        df['dot_status'] = df['dot_assignee'].apply(lambda x: 'not_started' if x is not None else None)
        
        # Add required UUID columns
        df['internal_uuid'] = [str(uuid.uuid4()) for _ in range(len(df))]
        df['internal_pipeline_id'] = pipeline_run_id
        
        # Add metadata columns
        df['data_type'] = data_type
        df['run_id'] = run_id
        df['modality'] = modality
        df['template_id'] = str(template.id) if template else None
        df['created_at'] = datetime.now(ZoneInfo("Asia/Kuala_Lumpur"))
        df['updated_at'] = datetime.now(ZoneInfo("Asia/Kuala_Lumpur"))
        df['created_by'] = str(self.current_user.id)
        df['updated_by'] = str(self.current_user.id)
        
        # Add template fields with dot_ prefix if template exists
        if template and template.fields:
            logger.info(f"Adding template fields for template {template.id}: {len(template.fields)} fields")
            for field in template.fields:
                # Handle both dict and object formats for field
                field_id = field.id if hasattr(field, 'id') else field.get('id')
                if field_id:
                    # Add dot_ prefixed field with None as default value
                    dot_field_name = f"dot_{field_id}"
                    if dot_field_name not in df.columns:
                        df[dot_field_name] = None
                        logger.debug(f"Added template field: {dot_field_name}")
        else:
            logger.info("No template or template fields found")
        
        # Convert all columns to string to avoid type issues
        for col in df.columns:
            df[col] = df[col].astype(str)
        
        # Debug logging for schema analysis
        logger.info(f"DataFrame schema for {data_type}/{run_id}: {len(df.columns)} columns")
        logger.info(f"Column names: {list(df.columns)}")
        if template:
            logger.info(f"Template {template.id} added {len(template.fields)} fields")
            
        return df
    
    def _write_to_delta(self, df: pd.DataFrame, delta_table_path: str, mode: str = "overwrite"):
        """
        Write DataFrame to Delta table with error handling.
        Uses overwrite mode by default.
        """
        try:
            # Log DataFrame info for debugging
            logger.info(f"DataFrame shape before writing: {df.shape}")
            logger.info(f"DataFrame columns ({len(df.columns)}): {list(df.columns)}")
            
            write_deltalake(
                table_or_uri=delta_table_path,
                data=df,
                mode=mode,
                storage_options=self.minio_delta_config,
                schema_mode="merge" if mode == "append" else None
            )
            logger.info(f"Successfully wrote {len(df)} records to Delta table with mode={mode}")
        except Exception as e:
            logger.error(f"Error writing to Delta table: {e}")
            logger.error(f"DataFrame columns: {list(df.columns)}")
            logger.error(f"DataFrame shape: {df.shape}")
            raise HTTPException(status_code=500, detail=f"Error writing to Delta table: {str(e)}")
    

    def _save_pipeline_run(
        self, 
        run_id: str, 
        run_name: str, 
        modality: str,
        backup_path: str,
        template: Optional[AnnotationTemplate],
        data_type: str,
    ) -> PipelineRun:
        """
        Save pipeline run information to the database.
        """
        try:
            # Create pipeline run record
            pipeline_run = PipelineRun(
                run_id=run_id,
                run_name=run_name,
                modality=modality,
                data_type=data_type,
                template_id=template.id if template else None,
                download_link=backup_path,  # Store backup path as download link
                created_by=str(self.current_user.id),
                created_at=datetime.now(),
                updated_by=str(self.current_user.id),
                updated_at=datetime.now(),
                status=0  # Initial status
            )
            
            # Add to session and commit
            self.session.add(pipeline_run)
            self.session.commit()
            self.session.refresh(pipeline_run)
            
            logger.info(f"Saved pipeline run to database: {pipeline_run.id}")
            return pipeline_run
            
        except Exception as e:
            self.session.rollback()
            logger.error(f"Error saving pipeline run to database: {e}")
            raise HTTPException(status_code=500, detail=f"Error saving to database: {str(e)}")
    
    async def upload(
        self, 
        file: UploadFile,
        data_type: str,
        run_id: str,
        run_name: str,
        modality: str,
    ) -> Dict[str, Any]:
        """
        Upload and process a zip file containing JSON data.
        
        Args:
            file: The uploaded zip file
            data_type: Type of data ('sft' or 'cpt')
            run_id: Run ID for this batch
            run_name: Run name for tracking
            modality: Data modality ('text', 'visual', or 'audio')
            
        Returns:
            Dictionary with upload results and metadata
        """
        if data_type not in ['sft', 'cpt']:
            raise HTTPException(status_code=400, detail="data_type must be 'sft' or 'cpt'")
            
        if modality not in ['text', 'visual', 'audio']:
            raise HTTPException(status_code=400, detail="modality must be 'text', 'visual', or 'audio'")
        
        # Check if run_id already exists in database
        existing_run = self.session.query(PipelineRun).filter(
            PipelineRun.run_id == run_id
        ).first()
        
        if existing_run:
            raise HTTPException(
                status_code=409, 
                detail=f"Run ID '{run_id}' already exists. Please use a different run_id."
            )
            
        # Get default template for the modality
        template = self._get_default_template(modality)
        if not template:
            logger.warning(f"No default template found for modality {modality}, proceeding without template")
        
        # Ensure bucket exists
        self._ensure_bucket_exists()
        
        # Track processing metrics
        total_records = 0
        total_chunks = 0
        processing_start = datetime.now()
        
        try:
            # Read the uploaded file content
            contents = await file.read()
            
            # Save original zip to MinIO for backup/audit
            backup_key = f"upload/{data_type}/{run_id}/{file.filename}"
            self.s3.put_object(
                Bucket=self.bucket_name,
                Key=backup_key,
                Body=contents,
                ContentType=file.content_type
            )
            logger.info(f"Backed up original file to: {backup_key}")
            
            # Create pipeline run first to get the ID for internal_pipeline_id
            backup_path = f"s3://{self.bucket_name}/{backup_key}"
            pipeline_run = self._save_pipeline_run(
                run_id=run_id,
                run_name=run_name,
                modality=modality,
                backup_path=backup_path,
                template=template,
                data_type=data_type
            )
            pipeline_run_id = str(pipeline_run.id)
            
            # Extract and process the zip file
            with tempfile.TemporaryDirectory() as tmpdir:
                tmp_path = Path(tmpdir)
                
                # Extract zip contents
                with zipfile.ZipFile(BytesIO(contents)) as zip_file:
                    zip_file.extractall(tmp_path)
                    logger.info(f"Extracted {len(zip_file.namelist())} files from zip")
                
                # Find JSON files (both regular and gzipped)
                json_files = list(tmp_path.rglob("*.json")) + list(tmp_path.rglob("*.json.gz"))
                if not json_files:
                    raise HTTPException(status_code=400, detail="No JSON files found in the zip")
                
                # Process each JSON file and collect all data
                delta_table_path = f"s3://{self.bucket_name}/{self.delta_path}/{data_type}/{run_id}"
                all_dataframes = []
                
                for json_file in json_files:
                    logger.info(f"Processing file: {json_file.name} ({json_file.stat().st_size / (1024*1024):.2f} MB)")
                    
                    # Chunk file by size if it's larger than 100MB
                    for file_chunk in self._chunk_file_by_size(json_file):
                        logger.info(f"Processing file chunk: {file_chunk.name}")
                        
                        # Parse all records from the file chunk
                        chunk_records = self._parse_json_stream(file_chunk)
                        
                        if chunk_records:
                            # Prepare DataFrame
                            df = self._prepare_dataframe(
                                chunk_records, 
                                data_type, 
                                run_id, 
                                modality, 
                                template, 
                                pipeline_run_id
                            )
                            
                            # Add to list for batch writing
                            all_dataframes.append(df)
                            total_records += len(df)
                            total_chunks += 1
                            
                            logger.info(f"Processed file chunk: {len(df)} records")
                
                # Write all data at once in overwrite mode to avoid schema conflicts
                if all_dataframes:
                    # Concatenate all DataFrames
                    combined_df = pd.concat(all_dataframes, ignore_index=True)
                    logger.info(f"Writing combined dataset with {len(combined_df)} records to Delta table")
                    
                    # Always use overwrite mode to replace entire table
                    self._write_to_delta(combined_df, delta_table_path, "overwrite")
                    
                    # Extract unique assignees and create pipeline_run_annotator records
                    if 'dot_assignee' in combined_df.columns:
                        # Get unique assignees (excluding None, empty, or 'None' values)
                        unique_assignees = combined_df['dot_assignee'].dropna()
                        unique_assignees = unique_assignees[
                            (unique_assignees != '') & 
                            (unique_assignees != 'None') & 
                            (unique_assignees != 'nan')
                        ].unique()
                        
                        if len(unique_assignees) > 0:
                            logger.info(f"Found {len(unique_assignees)} unique assignees in uploaded data")
                            
                            # Create annotator assignments dictionary (with 0 count as requested)
                            annotator_assignments = {str(assignee): 0 for assignee in unique_assignees}
                            
                            # Create pipeline_run_annotator records
                            try:
                                save_pipeline_annotator(
                                    db=self.session,
                                    annotator_assignments=annotator_assignments,
                                    pipeline_run_id=UUID(pipeline_run_id),
                                    assigned_at=datetime.now(ZoneInfo("Asia/Kuala_Lumpur")),
                                    refresh_count=False
                                )
                                logger.info(f"Created pipeline_run_annotator records for {len(unique_assignees)} assignees")
                            except Exception as e:
                                logger.warning(f"Failed to create pipeline_run_annotator records: {e}")
                                # Don't fail the upload for this
                        else:
                            logger.info("No valid assignees found in uploaded data")
                    else:
                        logger.info("No assignee column found in uploaded data")
                    
                    # Clean up memory
                    del combined_df
                    for df in all_dataframes:
                        del df
                else:
                    raise HTTPException(status_code=400, detail="No valid data found in uploaded files")
            
            # Update pipeline run with delta table path
            try:
                pipeline_run.download_link = delta_table_path  # Update with delta table path
                self.session.commit()
                logger.info(f"Updated pipeline run {pipeline_run.id} with delta table path")
            except Exception as e:
                logger.error(f"Error updating pipeline run with delta table path: {e}")
                # Don't fail the whole operation for this
            
            # Calculate processing time
            processing_time = (datetime.now() - processing_start).total_seconds()
            
            # Prepare response
            result = {
                "status": "success",
                "pipeline_id": str(pipeline_run.id),
                "run_id": run_id,
                "data_type": data_type,
                "run_name": run_name,
                "modality": modality,
                "template_id": str(template.id) if template else None,
                "template_name": template.name if template else None,
                "total_records": total_records,
                "total_chunks": total_chunks,
                "processing_time_seconds": processing_time,
                "records_per_second": total_records / processing_time if processing_time > 0 else 0,
                "delta_table_path": delta_table_path,
                "backup_path": backup_path,
                "created_by": str(self.current_user.id),
                "created_at": datetime.now(ZoneInfo("Asia/Kuala_Lumpur")).isoformat()
            }
            
            logger.info(f"Upload completed: {result}")
            return result
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Unexpected error during upload: {e}")
            raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")
    
    def get_table_info(self, data_type: str, run_id: str) -> Dict[str, Any]:
        """
        Get information about a Delta table and associated pipeline run.
        """
        try:
            delta_table_path = f"s3://{self.bucket_name}/{self.delta_path}/{data_type}/{run_id}"
            
            # Get Delta table metadata
            table = DeltaTable(
                delta_table_path,
                storage_options=self.minio_delta_config
            )
            
            version = table.version()
            files = table.files()
            
            # Get row count (this might be expensive for large tables)
            # Consider caching or storing this separately
            df_count = table.to_pandas().shape[0]
            
            # Get pipeline run information from database
            pipeline_run = self.session.query(PipelineRun).filter(
                PipelineRun.run_id == run_id
            ).first()
            
            result = {
                "data_type": data_type,
                "run_id": run_id,
                "version": version,
                "num_files": len(files),
                "row_count": df_count,
                "delta_table_path": delta_table_path
            }
            
            # Add pipeline run information if found
            if pipeline_run:
                result.update({
                    "pipeline_id": str(pipeline_run.id),
                    "run_name": pipeline_run.run_name,
                    "modality": pipeline_run.modality,
                    "template_id": str(pipeline_run.template_id) if pipeline_run.template_id else None,
                    "download_link": pipeline_run.download_link,
                    "created_by": pipeline_run.created_by,
                    "created_at": pipeline_run.created_at.isoformat(),
                    "updated_by": pipeline_run.updated_by,
                    "updated_at": pipeline_run.updated_at.isoformat(),
                })
            
            return result
            
        except Exception as e:
            logger.error(f"Error getting table info: {e}")
            raise HTTPException(status_code=404, detail=f"Table not found or error: {str(e)}")
    
    def get_pipeline_run(self, run_id: str) -> Dict[str, Any]:
        """
        Get pipeline run information from database.
        """
        try:
            pipeline_run = self.session.query(PipelineRun).filter(
                PipelineRun.run_id == run_id
            ).first()
            
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run not found: {run_id}")
            
            return {
                "pipeline_id": str(pipeline_run.id),
                "run_id": pipeline_run.run_id,
                "run_name": pipeline_run.run_name,
                "modality": pipeline_run.modality,
                "template_id": str(pipeline_run.template_id) if pipeline_run.template_id else None,
                "download_link": pipeline_run.download_link,
                "created_by": pipeline_run.created_by,
                "created_at": pipeline_run.created_at.isoformat(),
                "updated_by": pipeline_run.updated_by,
                "updated_at": pipeline_run.updated_at.isoformat()
            }
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error getting pipeline run: {e}")
            raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    def read_delta_by_pipeline_id(
        self, 
        pipeline_run_id: uuid.UUID, 
        page: int = 1, 
        page_size: int = 10,
        data_type: str = "sft",
        filters: Optional[filterPayload] = None
    ) -> PipelineDataResponse:
        """
        Read delta table data by pipeline_run_id with pagination and filtering.
        
        Args:
            pipeline_run_id: The pipeline run ID (database UUID)
            page: Page number (1-based)
            page_size: Number of records per page
            data_type: Data type ('sft' or 'cpt')
            filters: Optional filterPayload object with filter parameters:
                - search: String to search in internal_uuid, text, question, answer columns
                - status: List of status values to filter by dot_status
                - assignee: List of assignee UUIDs to filter by dot_assignee
            
        Returns:
            Dictionary with paginated data and metadata
        """
        try:
            # Get pipeline run information
            pipeline_run = self.session.query(PipelineRun).filter(
                PipelineRun.id == pipeline_run_id
            ).first()
            
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run not found: {pipeline_run_id}")
            
            # Construct delta table path based on pipeline run data
            delta_table_path = f"s3://{self.bucket_name}/{self.delta_path}/{data_type}/{pipeline_run.run_id}"
            logger.info(f"Reading delta table from: {delta_table_path}")
            
            # Load Delta table
            try:
                table = DeltaTable(
                    delta_table_path,
                    storage_options=self.minio_delta_config
                )
            except Exception as e:
                logger.error(f"Delta table not found for pipeline run: {pipeline_run_id}. Error loading Delta table at {delta_table_path}: {e}")
                raise HTTPException(status_code=404, detail=f"Delta table not found for pipeline run: {pipeline_run_id}")
            
            # Build PyArrow filter predicates for efficient querying
            import pyarrow.compute as pc
            
            # Always filter by pipeline_run_id
            predicates = [
                pc.field('internal_pipeline_id') == str(pipeline_run_id)
            ]
            
            # Don't apply status/assignee filters at Delta table level if we have pending updates
            # We'll apply them after merging to ensure we get correct results
            pending_updates = self.session.query(PipelineRunAnnotatorUpdates).filter(
                PipelineRunAnnotatorUpdates.pipeline_run_id == pipeline_run_id,
                PipelineRunAnnotatorUpdates.merge_status.in_(['pending', 'error'])
            ).first()  # Just check if any exist
            
            apply_filters_after_merge = bool(pending_updates) and filters and (filters.status or filters.assignee)
            
            # Only apply filters at Delta level if no pending updates
            if filters and not apply_filters_after_merge:
                if filters.status and isinstance(filters.status, list):
                    # Handle special case for "None" and "unassigned" - if either is passed, search for both
                    status_values = list(filters.status)  # Create a copy to avoid modifying original
                    if "None" in status_values or "unassigned" in status_values:
                        # Add both "None" and "unassigned" to the search
                        if "None" not in status_values:
                            status_values.append("None")
                        if "unassigned" not in status_values:
                            status_values.append("unassigned")
                    
                    predicates.append(pc.field('dot_status').isin(status_values))
                
                if filters.assignee and isinstance(filters.assignee, list):
                    predicates.append(pc.field('dot_assignee').isin(filters.assignee))
            
            # Combine all predicates
            combined_predicate = predicates[0]
            for pred in predicates[1:]:
                combined_predicate = combined_predicate & pred

            # Add search columns if search filter is provided
            if filters and filters.search:
                search_columns = ['text', 'question', 'answer', 'internal_uuid']
            
            # Get all available columns from table schema
            # TODO: In future, could optimize to only read required columns
            # all_columns = [field.name for field in table.schema().to_pyarrow()]
            # columns = [col for col in columns_to_read if col in all_columns]
            
            # Read with filters pushed down to storage layer
            # This is much more memory efficient as it only loads matching records
            df = table.to_pandas(filters=combined_predicate)
            
            # Deduplicate records based on internal_uuid, keeping the latest version
            # This handles cases where the same record was written multiple times
            if not df.empty and 'internal_uuid' in df.columns:
                # Sort by a timestamp field if available to keep the latest version
                timestamp_columns = ['updated_at', 'created_at', 'timestamp']
                sort_column = None
                for col in timestamp_columns:
                    if col in df.columns:
                        sort_column = col
                        break

                if sort_column:
                    # Sort by timestamp descending and keep first occurrence of each internal_uuid
                    df = df.sort_values(by=sort_column, ascending=False)

                # Drop duplicates, keeping the first (latest) occurrence
                df = df.drop_duplicates(subset=['internal_uuid'], keep='first')
                logger.info(f"Deduplicated records based on internal_uuid. Shape after deduplication: {df.shape}")

            # Merge pending updates from pipeline_run_annotator_updates table
            # Note: We already checked if pending updates exist above
            if apply_filters_after_merge or pending_updates:
                pending_updates = self.session.query(PipelineRunAnnotatorUpdates).filter(
                    PipelineRunAnnotatorUpdates.pipeline_run_id == pipeline_run_id,
                    PipelineRunAnnotatorUpdates.merge_status.in_(['pending', 'error'])  # Include both pending and error status
                ).all()
            else:
                pending_updates = []
            
            if pending_updates:
                logger.info(f"Found {len(pending_updates)} pending updates to merge")
                
                # Create a dictionary to track updates for each internal_uuid
                # Since pipeline_run_id + internal_uuid + merge_status=pending is unique,
                # there's only one pending update per internal_uuid
                updates_dict = {}
                for update in pending_updates:
                    try:
                        internal_uuid = update.internal_uuid
                        updated_data = update.payload.get('updated_data', {})

                        if internal_uuid:
                            # Just take the update as is - no need to compare updated_at
                            updates_dict[internal_uuid] = {
                                'updated_data': updated_data,
                                'updated_at': update.updated_at,
                                'updated_by': str(update.updated_by)
                            }
                    except Exception as e:
                        logger.warning(f"Error processing pending update {update.id}: {e}")
                        continue

                # Apply the updates to the dataframe
                for internal_uuid, update_info in updates_dict.items():
                    mask = df['internal_uuid'] == str(internal_uuid) # convert to string as deltatable cannot process UUID
                    if mask.any():
                        # Update existing row
                        for field, value in update_info['updated_data'].items():
                            if field in df.columns:
                                df.loc[mask, field] = value
                        # Update metadata fields
                        df.loc[mask, 'updated_by'] = update_info['updated_by']
                        df.loc[mask, 'updated_at'] = str(update_info['updated_at'])
                        
                        logger.info(f"Merged pending update for internal_uuid: {internal_uuid}")
            
            # Log dataframe info for debugging
            logger.info(f"DataFrame shape after filtering and merging: {df.shape}")
            logger.info(f"DataFrame columns: {list(df.columns)}")
            
            # Apply status/assignee filters after merge if needed
            if apply_filters_after_merge:
                if filters.status and isinstance(filters.status, list):
                    # Handle special case for "None" and "unassigned"
                    status_values = list(filters.status)
                    if "None" in status_values or "unassigned" in status_values:
                        if "None" not in status_values:
                            status_values.append("None")
                        if "unassigned" not in status_values:
                            status_values.append("unassigned")
                    
                    # Apply status filter
                    df = df[df['dot_status'].isin(status_values)]
                    logger.info(f"After status filter: {df.shape[0]} rows")
                
                if filters.assignee and isinstance(filters.assignee, list):
                    # Apply assignee filter
                    df = df[df['dot_assignee'].isin(filters.assignee)]
                    logger.info(f"After assignee filter: {df.shape[0]} rows")
            
            # TODO: For extremely large datasets, consider using PyArrow's lazy evaluation
            # with table.to_pyarrow_dataset() and only materializing after pagination
            
            # Apply search filter if provided (can't be pushed down as predicate)
            if filters and filters.search:
                search_term = filters.search.lower()
                search_columns = ['internal_uuid', 'text', 'question', 'answer']
                
                # Debug logging
                logger.info(f"Searching for term: '{search_term}' in columns: {search_columns}")
                logger.info(f"DataFrame has columns: {list(df.columns)}")
                logger.info(f"DataFrame shape before search: {df.shape}")
                
                # Create a mask for search across available columns
                search_mask = pd.Series([False] * len(df), index=df.index)
                for col in search_columns:
                    if col in df.columns:
                        # Convert column to string and search case-insensitively
                        col_mask = df[col].astype(str).str.lower().str.contains(search_term, na=False, regex=False)
                        matches = col_mask.sum()
                        logger.info(f"Column '{col}' has {matches} matches for search term '{search_term}'")
                        
                        # Debug: show first few values if searching internal_uuid
                        if col == 'internal_uuid' and len(df) > 0:
                            logger.info(f"Sample internal_uuid values: {df['internal_uuid'].head(3).tolist()}")
                        
                        search_mask = search_mask | col_mask
                
                total_matches = search_mask.sum()
                logger.info(f"Total matches found: {total_matches}")
                df = df[search_mask]
            
            if df.empty:
                return PipelineDataResponse(
                    page=page,
                    page_size=page_size,
                    total_rows=0,
                    total_pages=0,
                    template_id=str(pipeline_run.template_id) if pipeline_run.template_id else None,
                    data=[]
                )
            
            # Sort by created_at for consistent pagination
            df = df.sort_values('created_at', ascending=True)
            
            # Get template_id from the data
            template_id = str(pipeline_run.template_id) if pipeline_run.template_id else None
            
            # Calculate pagination
            total_rows = len(df)
            total_pages = (total_rows + page_size - 1) // page_size
            start_idx = (page - 1) * page_size
            end_idx = start_idx + page_size
            #
            ## Get page data
            page_df = df.iloc[start_idx:end_idx]
            #
            ## Convert to list of dictionaries
            data = page_df.to_dict(orient="records")
            
            # Clean up the data - convert NaN to None and ensure proper types
            for record in data:
                for key, value in record.items():
                    if pd.isna(value):
                        record[key] = None
            
            # Log sample data for debugging
            if data:
                logger.debug(f"Sample record keys: {list(data[0].keys())}")
                # Check if required fields are present
                required_fields = ['internal_uuid', 'run_id', 'internal_pipeline_id', 'modality', 'data_type', 
                                 'created_by', 'created_at', 'updated_by', 'updated_at']
                missing_fields = [field for field in required_fields if field not in data[0]]
                if missing_fields:
                    logger.warning(f"Missing required fields in data: {missing_fields}")
                    logger.warning(f"Available fields: {list(data[0].keys())}")
            
            try:
                return PipelineDataResponse(
                    page=page,
                    page_size=page_size,
                    total_rows=total_rows,
                    total_pages=total_pages,
                    template_id=template_id,
                    data=data
                )
            except ValidationError as e:
                logger.error(f"Validation error creating response: {e}")
                logger.error(f"First record: {data[0] if data else 'No data'}")
                raise HTTPException(status_code=500, detail=f"Data validation error: {str(e)}")
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error reading delta table by pipeline_id {pipeline_run_id}: {e}")
            raise HTTPException(status_code=500, detail=f"Error reading data: {str(e)}")
    
    def transform_annotation_data(self, pipeline_run_id: UUID, updated_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Transform updated_data based on the annotation template of the pipeline run.
        Prepends 'dot_' to keys that are present in the annotation template fields.
        
        Args:
            pipeline_run_id: The pipeline run ID
            updated_data: The data to transform
            
        Returns:
            Transformed data with dot_ prefixed keys for template fields
        """
        try:
            # Get the pipeline run to find the template_id
            pipeline_run = self.session.get(PipelineRun, pipeline_run_id)
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run {pipeline_run_id} not found")
            
            # If no template_id, return data as-is
            if not pipeline_run.template_id:
                logger.info(f"Pipeline run {pipeline_run_id} has no template, returning data as-is")
                return updated_data
            
            # Get the annotation template
            template = self.session.get(AnnotationTemplate, pipeline_run.template_id)
            if not template:
                logger.warning(f"Template {pipeline_run.template_id} not found, returning data as-is")
                return updated_data
            
            # Extract field ids from the template
            # template.fields is a list of dictionaries, not objects
            template_field_ids = {field['id'] for field in template.fields if isinstance(field, dict) and 'id' in field}
            
            # Transform the data
            transformed_data = {}
            for key, value in updated_data.items():
                if key in template_field_ids:
                    # Prepend dot_ to template field keys
                    transformed_data[f"dot_{key}"] = value
                else:
                    # Keep non-template fields as-is
                    transformed_data[key] = value
            
            logger.info(f"Transformed {len(updated_data)} fields, {len([k for k in transformed_data if k.startswith('dot_')])} with dot_ prefix")
            
            return transformed_data
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error transforming annotation data: {e}")
            raise HTTPException(status_code=500, detail=f"Error transforming data: {str(e)}")
    
    def get_pipeline_stats(self, pipeline_run_id: uuid.UUID, filters: Optional[filterPayload] = None) -> PipelineStatsResponse:
        """
        Get statistics for a pipeline run including status counts.
        Merges pending updates with Delta table data for accurate counts.
        
        Args:
            pipeline_run_id: The pipeline run ID
            filters: Optional filters to apply (search, status, assignee)
            
        Returns:
            PipelineStatsResponse with total and status breakdown
        """
        try:
            # Get pipeline run information
            pipeline_run = self.session.query(PipelineRun).filter(
                PipelineRun.id == pipeline_run_id
            ).first()
            
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run not found: {pipeline_run_id}")
            
            # Construct delta table path
            data_type = pipeline_run.data_type or "sft"
            delta_table_path = f"s3://{self.bucket_name}/{self.delta_path}/{data_type}/{pipeline_run.run_id}"
            logger.info(f"Reading delta table from: {delta_table_path}")
            
            # Load Delta table
            try:
                table = DeltaTable(
                    delta_table_path,
                    storage_options=self.minio_delta_config
                )
            except Exception as e:
                logger.error(f"Delta table not found: {e}")
                raise HTTPException(status_code=404, detail=f"Delta table not found for pipeline run: {pipeline_run_id}")
            
            # Read all data for this pipeline run
            import pyarrow.compute as pc
            
            # Build filter predicates
            predicates = [pc.field('internal_pipeline_id') == str(pipeline_run_id)]
            
            # Check if we have pending updates - if so, don't apply status/assignee filters at Delta level
            pending_updates_exist = self.session.query(PipelineRunAnnotatorUpdates).filter(
                PipelineRunAnnotatorUpdates.pipeline_run_id == pipeline_run_id,
                PipelineRunAnnotatorUpdates.merge_status.in_(['pending', 'error'])
            ).first() is not None
            
            apply_filters_after_merge = pending_updates_exist and filters and (filters.status or filters.assignee)
            
            # Only apply filters at Delta level if no pending updates
            if filters and not apply_filters_after_merge:
                if filters.status and isinstance(filters.status, list):
                    status_values = list(filters.status)
                    if "None" in status_values or "unassigned" in status_values:
                        if "None" not in status_values:
                            status_values.append("None")
                        if "unassigned" not in status_values:
                            status_values.append("unassigned")
                    predicates.append(pc.field('dot_status').isin(status_values))
                
                if filters.assignee and isinstance(filters.assignee, list):
                    predicates.append(pc.field('dot_assignee').isin(filters.assignee))
            
            # Combine predicates
            combined_predicate = predicates[0]
            for pred in predicates[1:]:
                combined_predicate = combined_predicate & pred
            
            df = table.to_pandas(filters=combined_predicate)
            
            # Sort and get latest version of each record to handle duplicates
            if not df.empty:
                # First filter out null internal_uuid to ensure proper deduplication
                df = df[df['internal_uuid'].notna()]
                # Sort and deduplicate
                df = df.sort_values(by=['internal_uuid', 'updated_at'], ascending=[True, False])
                df = df.drop_duplicates(subset=['internal_uuid'], keep='first')
                logger.info(f"After deduplication for stats: {df.shape[0]} unique records")
            
            # Get pending updates
            pending_updates = self.session.query(PipelineRunAnnotatorUpdates).filter(
                PipelineRunAnnotatorUpdates.pipeline_run_id == pipeline_run_id,
                PipelineRunAnnotatorUpdates.merge_status.in_(['pending', 'error'])
            ).all()
            
            # Merge pending updates if any
            if pending_updates:
                logger.info(f"Merging {len(pending_updates)} pending updates for stats")
                
                # Create a dictionary to track the latest update for each internal_uuid
                updates_dict = {}
                for update in pending_updates:
                    try:
                        internal_uuid = update.internal_uuid
                        updated_data = update.payload.get('updated_data', {})
                        
                        if internal_uuid:
                            # Just take the update - unique constraint ensures only one pending per internal_uuid
                            updates_dict[internal_uuid] = {
                                'updated_data': updated_data,
                                'updated_at': update.updated_at
                            }
                    except Exception as e:
                        logger.warning(f"Error processing pending update: {e}")
                        continue
                
                # Apply the updates to the dataframe
                for internal_uuid, update_info in updates_dict.items():
                    mask = df['internal_uuid'] == str(internal_uuid) # convert to string as deltatable cannot process UUID
                    if mask.any():
                        for field, value in update_info['updated_data'].items():
                            if field in df.columns:
                                df.loc[mask, field] = value
            
            # Apply filters after merge if needed
            if apply_filters_after_merge:
                if filters.status and isinstance(filters.status, list):
                    status_values = list(filters.status)
                    if "None" in status_values or "unassigned" in status_values:
                        if "None" not in status_values:
                            status_values.append("None")
                        if "unassigned" not in status_values:
                            status_values.append("unassigned")
                    df = df[df['dot_status'].isin(status_values)]
                
                if filters.assignee and isinstance(filters.assignee, list):
                    df = df[df['dot_assignee'].isin(filters.assignee)]
            
            # Apply search filter if provided
            if filters and filters.search:
                search_term = filters.search.lower()
                search_columns = ['internal_uuid', 'text', 'question', 'answer']
                
                # Create a mask for search across available columns
                search_mask = pd.Series([False] * len(df), index=df.index)
                for col in search_columns:
                    if col in df.columns:
                        col_mask = df[col].astype(str).str.lower().str.contains(search_term, na=False, regex=False)
                        search_mask = search_mask | col_mask
                
                df = df[search_mask]
            
            # Calculate statistics
            total = len(df)
            
            # Count by status
            status_counts = df['dot_status'].value_counts().to_dict() if 'dot_status' in df.columns else {}
            
            # Handle None/unassigned as the same
            unassigned_count = status_counts.get('None', 0) + status_counts.get('unassigned', 0) + status_counts.get(None, 0)
            
            # Build response with all required statuses
            stats = PipelineStatsResponse(
                total=total,
                in_progress=status_counts.get('in_progress', 0),
                annotation_complete=status_counts.get('annotation_complete', 0),
                ready_for_qa=status_counts.get('ready_for_qa', 0),
                qa_approve=status_counts.get('qa_approve', 0),
                rework=status_counts.get('rework', 0),
                unassigned=unassigned_count,
                not_started=status_counts.get('not_started', 0)
            )
            
            logger.info(f"Pipeline stats: total={total}, statuses={status_counts}")
            
            return stats
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error getting pipeline stats: {e}")
            raise HTTPException(status_code=500, detail=f"Error calculating stats: {str(e)}")
    
    def allocate_annotators_to_pipeline_run(self, annotator_assignments: Dict[str, int], pipeline_run_id: UUID) -> Dict[str, Any]:
        """
        Allocate annotators to a pipeline run by updating the Delta table directly.
        Creates a single parquet file with all assignment updates.
        
        Args:
            annotator_assignments: Dictionary mapping user_id to number of questions
            pipeline_run_id: The pipeline run ID (database UUID)
            
        Returns:
            Dictionary with allocation results
        """
        try:
            # Get pipeline run information
            pipeline_run = self.session.query(PipelineRun).filter(
                PipelineRun.id == pipeline_run_id
            ).first()
            
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run not found: {pipeline_run_id}")
            
            # Construct delta table path
            data_type = pipeline_run.data_type or "sft"
            delta_table_path = f"s3://{self.bucket_name}/{self.delta_path}/{data_type}/{pipeline_run.run_id}"
            logger.info(f"Reading delta table from: {delta_table_path}")
            
            # Load Delta table
            try:
                table = DeltaTable(
                    delta_table_path,
                    storage_options=self.minio_delta_config
                )
            except Exception as e:
                logger.error(f"Delta table not found: {e}")
                raise HTTPException(status_code=404, detail=f"Delta table not found for pipeline run: {pipeline_run_id}")
            
            # Get the original schema before reading
            original_schema = table.schema()
            logger.info(f"Delta table schema has {len(original_schema.fields)} fields")
            
            # Read ALL data from the table (not just for this pipeline run)
            # This is necessary because we're using overwrite mode
            all_df = table.to_pandas()
            logger.info(f"Full DataFrame has {len(all_df.columns)} columns")
            
            # Now filter to just this pipeline run for processing
            import pyarrow.compute as pc
            df = all_df[all_df['internal_pipeline_id'] == str(pipeline_run_id)].copy()
            logger.info(f"Filtered DataFrame has {len(df.columns)} columns")
            
            if df.empty:
                raise HTTPException(status_code=404, detail=f"No data found for pipeline run: {pipeline_run_id}")
            
            # Sort and get latest version of each record
            logger.info(f"DataFrame before sorting has {len(df.columns)} columns")
            df = df.sort_values(by=['internal_uuid', 'updated_at'], ascending=[True, False])
            df = df.drop_duplicates(subset=['internal_uuid'], keep='first')
            logger.info(f"DataFrame after deduplication has {len(df.columns)} columns")
            
            # Find unassigned questions (dot_assignee is None, 'None', or empty)
            unassigned_mask = (
                df['dot_assignee'].isna() | 
                (df['dot_assignee'] == 'None') | 
                (df['dot_assignee'] == '') |
                (df['dot_assignee'] == 'nan')
            )
            unassigned_df = df[unassigned_mask].copy()
            
            if unassigned_df.empty:
                raise HTTPException(status_code=400, detail="No unassigned questions available for allocation")
            
            logger.info(f"Found {len(unassigned_df)} unassigned questions for allocation")
            
            # Validate total requested assignments
            logger.info(f"Annotator assignments received: {annotator_assignments}")
            
            # Ensure all values are integers and calculate total
            try:
                total_requested = sum(int(count) for count in annotator_assignments.values())
            except (ValueError, TypeError) as e:
                logger.error(f"Invalid annotator assignment values: {annotator_assignments}")
                raise HTTPException(
                    status_code=400, 
                    detail=f"All assignment counts must be integers: {str(e)}"
                )
            
            available_questions = len(unassigned_df)
            
            if total_requested > available_questions:
                raise HTTPException(
                    status_code=400, 
                    detail=f"Requested {total_requested} questions but only {available_questions} unassigned questions available"
                )
            
            # Update the DataFrame in-place instead of creating new records
            current_time = datetime.now(ZoneInfo("Asia/Kuala_Lumpur")).strftime('%Y-%m-%d %H:%M:%S.%f')
            assigned_count = 0
            assignment_summary = {}
            
            for user_id, requested_count in annotator_assignments.items():
                # Ensure requested_count is an integer
                requested_count = int(requested_count)
                if requested_count <= 0:
                    continue
                
                # Get the indices of the next batch of unassigned questions
                end_idx = min(assigned_count + requested_count, len(unassigned_df))
                questions_for_user = unassigned_df.iloc[assigned_count:end_idx]
                
                if len(questions_for_user) < requested_count:
                    logger.warning(f"Only {len(questions_for_user)} questions available for user {user_id}, requested {requested_count}")
                
                # Update both the filtered df and the all_df with assignments
                for idx in questions_for_user.index:
                    df.loc[idx, 'dot_assignee'] = str(user_id)
                    df.loc[idx, 'dot_status'] = 'not_started'
                    df.loc[idx, 'updated_at'] = current_time
                    df.loc[idx, 'updated_by'] = str(self.current_user.id)
                    
                    # Also update in the full dataframe
                    all_df.loc[idx, 'dot_assignee'] = str(user_id)
                    all_df.loc[idx, 'dot_status'] = 'not_started'
                    all_df.loc[idx, 'updated_at'] = current_time
                    all_df.loc[idx, 'updated_by'] = str(self.current_user.id)
                
                actual_assigned = len(questions_for_user)
                assignment_summary[user_id] = {
                    'requested': requested_count,
                    'assigned': actual_assigned
                }
                assigned_count += actual_assigned
                
                logger.info(f"Allocated {actual_assigned} questions to user {user_id}")
            
            # refresh pipeline_run_annotator records for the assigned annotators
            save_pipeline_annotator(
                db=self.session,
                annotator_assignments=annotator_assignments,
                pipeline_run_id=pipeline_run_id,
                assigned_at=datetime.now(ZoneInfo("Asia/Kuala_Lumpur")),
                refresh_count=False
            )
            logger.info(f"Created pipeline_run_annotator records for {len(annotator_assignments)} annotators")

            if assigned_count == 0:
                raise HTTPException(status_code=200, detail="No assignments to process")
            
            # Convert all columns to string to avoid type issues in the full dataframe
            for col in all_df.columns:
                all_df[col] = all_df[col].astype(str)
            
            logger.info(f"Overwriting Delta table with {len(all_df)} total records (updated {assigned_count} assignments)")
            
            # Overwrite the entire table with ALL data (this ensures no duplication and preserves schema)
            self._write_to_delta(all_df, delta_table_path, "overwrite")
            
            result = {
                "status": "success",
                "pipeline_run_id": str(pipeline_run_id),
                "total_assigned": assigned_count,
                "total_available": available_questions,
                "assignment_summary": assignment_summary,
                "updated_by": str(self.current_user.id)
            }
            
            logger.info(f"Annotator allocation completed: {result}")
            return result
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error allocating annotators: {e}")
            raise HTTPException(status_code=500, detail=f"Error allocating annotators: {str(e)}")
    
    def get_pipeline_run_annotator_stats(self, pipeline_run_id: UUID) -> List[Dict[str, Any]]:
        """
        Get annotator statistics for a pipeline run by user_id.
        Returns stats for each annotator including counts by status and completion rate.
        
        Args:
            pipeline_run_id: The pipeline run ID (database UUID)
            
        Returns:
            List of dictionaries with annotator stats
        """
        try:
            # Get pipeline run information
            pipeline_run = self.session.query(PipelineRun).filter(
                PipelineRun.id == pipeline_run_id
            ).first()
            
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run not found: {pipeline_run_id}")
            
            # Construct delta table path
            data_type = pipeline_run.data_type or "sft"
            delta_table_path = f"s3://{self.bucket_name}/{self.delta_path}/{data_type}/{pipeline_run.run_id}"
            logger.info(f"Reading delta table from: {delta_table_path}")
            
            # Load Delta table
            try:
                table = DeltaTable(
                    delta_table_path,
                    storage_options=self.minio_delta_config
                )
            except Exception as e:
                logger.error(f"Delta table not found: {e}")
                raise HTTPException(status_code=404, detail=f"Delta table not found for pipeline run: {pipeline_run_id}")
            
            # Read data for this pipeline run
            import pyarrow.compute as pc
            predicates = [pc.field('internal_pipeline_id') == str(pipeline_run_id)]
            combined_predicate = predicates[0]
            
            df = table.to_pandas(filters=combined_predicate)
            
            if df.empty:
                return []
            
            # Sort and get latest version of each record to handle duplicates
            # First filter out null internal_uuid to ensure proper deduplication
            df = df[df['internal_uuid'].notna()]
            # Sort and deduplicate
            df = df.sort_values(by=['internal_uuid', 'updated_at'], ascending=[True, False])
            df = df.drop_duplicates(subset=['internal_uuid'], keep='first')
            logger.info(f"After deduplication for annotator stats: {df.shape[0]} unique records")
            
            # Get pending updates
            pending_updates = self.session.query(PipelineRunAnnotatorUpdates).filter(
                PipelineRunAnnotatorUpdates.pipeline_run_id == pipeline_run_id,
                PipelineRunAnnotatorUpdates.merge_status.in_(['pending', 'error'])
            ).all()
            
            # Merge pending updates if any
            if pending_updates:
                logger.info(f"Merging {len(pending_updates)} pending updates for annotator stats")
                
                # Create a dictionary to track the latest update for each internal_uuid
                updates_dict = {}
                for update in pending_updates:
                    try:
                        internal_uuid = update.internal_uuid
                        updated_data = update.payload.get('updated_data', {})
                        
                        if internal_uuid:
                            # Just take the update - unique constraint ensures only one pending per internal_uuid
                            updates_dict[internal_uuid] = {
                                'updated_data': updated_data,
                                'updated_at': update.updated_at
                            }
                    except Exception as e:
                        logger.warning(f"Error processing pending update: {e}")
                        continue
                
                # Apply the updates to the dataframe
                for internal_uuid, update_info in updates_dict.items():
                    mask = df['internal_uuid'] == str(internal_uuid) # convert to string as deltatable cannot process UUID
                    if mask.any():
                        for field, value in update_info['updated_data'].items():
                            if field in df.columns:
                                df.loc[mask, field] = value
            
            # Get all pipeline_run_annotator records for this pipeline run
            from src.annotator.annotator_model import PipelineRunAnnotator
            pipeline_run_annotators = self.session.query(PipelineRunAnnotator).filter(
                PipelineRunAnnotator.pipeline_run_id == pipeline_run_id
            ).all()
            
            # Get user information
            from src.user.user_service import UserService
            user_service = UserService(self.session)
            
            # Initialize stats for all annotators
            annotator_stats = {}
            for annotator in pipeline_run_annotators:
                user = user_service.get_user(annotator.user_id)
                if user:
                    annotator_stats[str(annotator.user_id)] = {
                        'id': str(annotator.user_id),
                        'name': user.name,
                        'not_started': 0,
                        'in_progress': 0,
                        'annotation_complete': 0,
                        'ready_for_qa': 0,
                        'qa_approve': 0,
                        'rework': 0,
                        'unassigned': 0,
                        'total': 0,
                        'completion_rate': 0.0
                    }
            
            # Count records by assignee and status
            if 'dot_assignee' in df.columns and 'dot_status' in df.columns:
                for _, row in df.iterrows():
                    assignee = str(row['dot_assignee']) if pd.notna(row['dot_assignee']) else None
                    status = str(row['dot_status']) if pd.notna(row['dot_status']) else None
                    
                    # Skip if no assignee or if assignee is not in our annotator list
                    if not assignee or assignee in ['None', 'nan', ''] or assignee not in annotator_stats:
                        continue
                    
                    # Map status values
                    if status in ['None', 'nan', '', None]:
                        status_key = 'unassigned'
                    elif status == 'not_started':
                        status_key = 'not_started'
                    elif status == 'in_progress':
                        status_key = 'in_progress'
                    elif status == 'annotation_complete':
                        status_key = 'annotation_complete'
                    elif status == 'ready_for_qa':
                        status_key = 'ready_for_qa'
                    elif status == 'qa_approve':
                        status_key = 'qa_approve'
                    elif status == 'rework':
                        status_key = 'rework'
                    else:
                        # Handle any unknown status as unassigned
                        status_key = 'unassigned'
                    
                    # Increment counts
                    annotator_stats[assignee][status_key] += 1
                    annotator_stats[assignee]['total'] += 1
            
            # Calculate completion rates
            for user_id, stats in annotator_stats.items():
                total = stats['total']
                if total > 0:
                    # Calculate completion rate based on annotation_complete out of total assigned
                    completed = stats['annotation_complete']
                    stats['completion_rate'] = round(completed / total, 4)
                else:
                    stats['completion_rate'] = 0.0
            
            # Convert to list of dictionaries
            result = list(annotator_stats.values())
            
            logger.info(f"Generated annotator stats for {len(result)} annotators")
            return result
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error getting pipeline run annotator stats: {e}")
            raise HTTPException(status_code=500, detail=f"Error getting annotator stats: {str(e)}")
    
    def create_audit_trail_edit_log(self, updated_data: Dict[str, Any], updated_fields: List[str]) -> List[Dict[str, Any]]:
        """
        Transform updated_data and updated_fields into an array of JSON objects for audit trail.
        
        Args:
            updated_data: Dictionary of field updates
            updated_fields: List of field names that were updated
            
        Returns:
            List of dictionaries with format: {field: str, old: str, new: str}
        """
        edit_log = []
        
        for field in updated_fields:
            edit_entry = AuditTrailEditEntry(
                field=field,
                value=updated_data.get(field, None)
            )
            edit_log.append(edit_entry.dict())
            
        return edit_log
    
    def get_question_edit_history(self, pipeline_run_id: UUID, question_id: str) -> List[Dict[str, Any]]:
        """
        Retrieve the edit history of a specific question from Delta Lake history and audit trail.
        
        Args:
            pipeline_run_id: The pipeline run ID (database UUID)
            question_id: The internal_uuid of the question
            
        Returns:
            List of dictionaries containing the merged history of edits for the question
        """
        try:
            logger.info(f"Getting edit history for pipeline_run_id: {pipeline_run_id}, question_id: {question_id}")
            # Get pipeline run information
            pipeline_run = self.session.query(PipelineRun).filter(
                PipelineRun.id == pipeline_run_id
            ).first()
            
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run not found: {pipeline_run_id}")
            
            all_history = []
            
            # 1. Try to get Delta Lake history first
            try:
                data_type = pipeline_run.data_type or "sft"
                delta_table_history_path = f"s3://{self.bucket_name}/{self.delta_path}/{data_type}/{pipeline_run.run_id}_history"
                logger.info(f"Reading delta table history from: {delta_table_history_path}")
                
                history_table = DeltaTable(
                    delta_table_history_path,
                    storage_options=self.minio_delta_config
                )
                
                # Read data with filter for the specific question
                # Filter by both pipeline_run_id and question_id
                predicates = [
                    pc.field('pipeline_run_id') == str(pipeline_run_id),
                    pc.field('internal_uuid') == str(question_id)
                ]
                
                # Combine predicates
                combined_predicate = predicates[0]
                for pred in predicates[1:]:
                    combined_predicate = combined_predicate & pred
                
                # Read filtered data
                df = history_table.to_pandas(filters=combined_predicate)
                
                if not df.empty:
                    logger.info(f"Delta Lake dataframe columns: {df.columns.tolist()}")
                    logger.info(f"Delta Lake dataframe shape: {df.shape}")
                    
                    # Sort by timestamp to get chronological order
                    if 'created_at' in df.columns:
                        df = df.sort_values('created_at', ascending=True)
                    
                    # Convert to list of dictionaries
                    delta_records = df.to_dict(orient='records')
                    
                    # The Delta Lake history table already has the audit trail format
                    for record in delta_records:
                        # Clean up NaN values
                        for key, value in record.items():
                            if pd.isna(value):
                                record[key] = None
                        
                        # The record already has the correct format from save_history.py
                        created_at = record.get('created_at')
                        if created_at:
                            # Handle both datetime objects and strings
                            if isinstance(created_at, str):
                                created_at_str = created_at
                            else:
                                # Convert datetime to ISO format string
                                created_at_str = created_at.isoformat()
                        else:
                            created_at_str = ''
                        
                        transformed_record = {
                            "id": str(record.get('id', '')),
                            "pipeline_run_id": str(record.get('pipeline_run_id', '')),
                            "internal_uuid": str(record.get('internal_uuid', '')),
                            "edit_log": record.get('edit_log', '[]'),  # Already a JSON string
                            "created_at": created_at_str,
                            "created_by": str(record.get('created_by', ''))
                        }
                        all_history.append(transformed_record)
                    
                    logger.info(f"Retrieved {len(delta_records)} delta history records for question {question_id}")
                else:
                    logger.info(f"Delta Lake query returned empty dataframe for question {question_id}")
                
            except Exception as e:
                logger.warning(f"Delta table history not available or error: {e}")
                import traceback
                logger.warning(f"Traceback: {traceback.format_exc()}")
            
            # 2. Get audit trail data from database
            try:
                from src.data.data_model import PipelineRunAuditTrail
                
                # Ensure question_id is properly formatted as UUID
                try:
                    question_uuid = UUID(question_id)
                except ValueError:
                    logger.error(f"Invalid UUID format for question_id: {question_id}")
                    question_uuid = question_id
                
                audit_records = self.session.query(PipelineRunAuditTrail).filter(
                    PipelineRunAuditTrail.pipeline_run_id == pipeline_run_id,
                    PipelineRunAuditTrail.internal_uuid == question_uuid
                ).order_by(PipelineRunAuditTrail.created_at.asc()).all()
                
                logger.info(f"Found {len(audit_records)} audit trail records in database")
                
                # Transform audit trail records
                for record in audit_records:
                    audit_data = {
                        "id": str(record.id),
                        "pipeline_run_id": str(record.pipeline_run_id),
                        "internal_uuid": str(record.internal_uuid),
                        "edit_log": json.dumps(record.edit_log) if isinstance(record.edit_log, (dict, list)) else record.edit_log,
                        "created_at": record.created_at.isoformat() if record.created_at else '',
                        "created_by": str(record.created_by) if record.created_by else ''
                    }
                    all_history.append(audit_data)
                
                logger.info(f"Retrieved {len(audit_records)} audit trail records for question {question_id}")
                
            except Exception as e:
                logger.warning(f"Error retrieving audit trail data: {e}")
                import traceback
                logger.warning(f"Traceback: {traceback.format_exc()}")
            
            # 3. Sort all records by created_at timestamp (audit trail data is considered latest)
            def get_timestamp(record):
                try:
                    timestamp_str = record.get('created_at', '')
                    if timestamp_str:
                        # Handle both ISO format and other datetime formats
                        if isinstance(timestamp_str, str):
                            # Parse string datetime
                            if 'T' in timestamp_str:
                                dt = datetime.fromisoformat(timestamp_str.replace('Z', '+00:00'))
                            else:
                                dt = datetime.fromisoformat(timestamp_str)
                        else:
                            # Already a datetime object
                            dt = timestamp_str
                        
                        # Ensure datetime is timezone-aware (UTC if no timezone)
                        if dt.tzinfo is None:
                            from datetime import timezone
                            dt = dt.replace(tzinfo=timezone.utc)
                        
                        return dt
                    
                    # Return min datetime with UTC timezone
                    from datetime import timezone
                    return datetime.min.replace(tzinfo=timezone.utc)
                except Exception as e:
                    logger.warning(f"Error parsing timestamp: {e}")
                    from datetime import timezone
                    return datetime.min.replace(tzinfo=timezone.utc)
            
            all_history.sort(key=get_timestamp)
            
            logger.info(f"Retrieved total {len(all_history)} history records for question {question_id}")
            return all_history
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error retrieving question edit history: {e}")
            raise HTTPException(status_code=500, detail=f"Error retrieving edit history: {str(e)}")

