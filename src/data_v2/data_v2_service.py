# This is the data_v2_service module for the package

import boto3
import json
import uuid
from uuid import UUID
import tempfile
import zipfile
import gzip
from io import BytesIO
from pathlib import Path
from datetime import datetime
from typing import Dict, List, Any, Optional, Iterator
from sqlmodel import Session, select
from sqlalchemy import insert, update
from src.config import Config
from src.user.user_model import User
from src.data_v2.data_v2_model import PipelineRun
from src.data_v2.data_v2_model import PipelineRunData
from src.annotationTemplate.annotationTemplate_model import AnnotationTemplate
from src.project.project_model import ProjectPipelineRun
from src.utils.datetime import get_gmt8_now
from fastapi import HTTPException, UploadFile
import logging
import newrelic.agent
from src.annotator.annotator_model import PipelineRunAnnotator
from src.user.user_service import UserService
from src.data_v2.data_v2_schema import PipelineDataResponseV2, PipelineDataItemV2, PipelineStatsResponseV2, PipelineDetailsResponse
import math
from sqlalchemy import and_, or_, func, String, case
import random
import io
from src.utils.file import FileManager

logger = logging.getLogger(__name__)

class DataV2Service:
    """
    Service for handling data uploads and saving to pipeline_run_data table.
    """
    
    # Configuration for chunk processing
    CHUNK_SIZE = 5000  # Number of records to process at once
    BULK_INSERT_SIZE = 1000  # Number of records to insert in a single bulk operation
    
    def __init__(self, session: Session, current_user: User):
        self.session = session
        self.current_user = current_user
        
        # MinIO configuration
        self.minio_config = {
            "aws_access_key_id": Config.MINIO_ACCESS_KEY,
            "aws_secret_access_key": Config.MINIO_SECRET_KEY,
            "endpoint_url": Config.MINIO_ENDPOINT_URL,
            "region_name": "us-east-1"
        }
        
        self.s3 = boto3.client("s3", **self.minio_config)
        self.bucket_name = Config.DELTA_TABLE_BUCKET
    
    def get_pipeline_run_status(self, pipeline_run: PipelineRun) -> str:
        """
        Determine the status of a pipeline run based on its timestamps.
        
        Args:
            pipeline_run: The PipelineRun object
            
        Returns:
            Status string: "CLOSED", "NOT_STARTED", "IN_PROGRESS", or "ANNOTATION_ENDED"
        """
        if pipeline_run.closed_at:
            return "CLOSED"
        if not pipeline_run.start_at:
            return "NOT_STARTED"
        # start_at is not empty/null
        now = datetime.now()
        if now < pipeline_run.start_at:
            return "NOT_STARTED"
        elif pipeline_run.start_at <= now < pipeline_run.end_at:
            return "IN_PROGRESS"
        else:  # now >= pipeline_run.end_at
            return "ANNOTATION_ENDED"
    
    def _user_has_qa_permission(self) -> bool:
        """
        Check if the current user has QA permissions based on their roles.
        Returns True if user has QA Lead, QA, Admin, or Ops Manager role.
        """
        if not self.current_user or not hasattr(self.current_user, 'roles'):
            return False
        
        # Check if user has any of the QA-related roles
        qa_roles = {'QA Lead', 'QA', 'Admin', 'Ops Manager'}
        user_role_names = {role.name for role in self.current_user.roles}
        
        return bool(qa_roles & user_role_names)
    
    def _get_permission_filters(self):
        """
        Get permission-based filters and conditions for the current user.
        
        Returns:
            tuple: (permission_conditions, filters) where:
                - permission_conditions: List of SQLAlchemy conditions for WHERE clause
                - filters: Dict of filters for statistics queries
        """
        filters = {}
        permission_conditions = []

        if self.current_user and hasattr(self.current_user, 'roles'):
            # Get all permissions from user's roles
            user_permissions = []
            for role in self.current_user.roles:
                if hasattr(role, 'permissions'):
                    for permission in role.permissions:
                        user_permissions.append(permission.name)
            
            # Check if user has view all permission
            has_view_all = 'dataset.content.view.all' in user_permissions
            
            # If user doesn't have view all, apply filters based on other permissions
            if not has_view_all:
                has_qa_review = 'dataset.annotation.qa.review' in user_permissions
                has_annotation_add = 'dataset.annotation.add' in user_permissions
                
                # Build OR conditions for permissions
                if has_qa_review:
                    permission_conditions.append(PipelineRunData.reviewer == self.current_user.id)
                    filters['reviewer'] = [str(self.current_user.id)]
                
                if has_annotation_add:
                    permission_conditions.append(PipelineRunData.assignee == self.current_user.id)
                    filters['assignee'] = [str(self.current_user.id)]
        
        return permission_conditions, filters
        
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
                AnnotationTemplate.is_active == True,
                AnnotationTemplate.modality == modality
            ).first()
            
            if not template:
                logger.warning(f"No default template found for modality: {modality}")
                return None
                
            return template
        except Exception as e:
            logger.error(f"Error getting default template for modality {modality}: {e}")
            return None
            
    def _parse_json_file_chunks(self, file_path: Path) -> Iterator[List[Dict]]:
        """
        Parse JSON data from a file in chunks (supports both regular and gzipped files).
        Yields chunks of records to avoid loading entire file into memory.
        """
        is_gzipped = file_path.suffix.lower() == '.gz' or file_path.name.endswith('.json.gz')
        
        try:
            # Open file with appropriate handler
            if is_gzipped:
                f = gzip.open(file_path, 'rt', encoding='utf-8')
            else:
                f = open(file_path, 'r', encoding='utf-8')
            
            try:
                # Check first character to determine format
                first_char = f.read(1)
                if not first_char:
                    return
                    
                f.seek(0)
                
                if first_char == '[':
                    # JSON array format - load and yield in chunks
                    f.seek(0)
                    data = json.load(f)
                    if isinstance(data, list):
                        for i in range(0, len(data), self.CHUNK_SIZE):
                            yield data[i:i + self.CHUNK_SIZE]
                    else:
                        yield [data]
                else:
                    # Newline-delimited JSON - naturally chunked
                    f.seek(0)
                    chunk = []
                    for line in f:
                        line = line.strip()
                        if line:
                            try:
                                obj = json.loads(line)
                                chunk.append(obj)
                                if len(chunk) >= self.CHUNK_SIZE:
                                    yield chunk
                                    chunk = []
                            except json.JSONDecodeError:
                                logger.warning(f"Skipping invalid JSON line: {line[:100]}...")
                                continue
                    if chunk:
                        yield chunk
                        
            finally:
                f.close()
                
        except Exception as e:
            logger.error(f"Error parsing JSON file {file_path}: {e}")
            return
            
    def _bulk_insert_records(
        self, 
        records: List[Dict], 
        pipeline_run_id: uuid.UUID,
        template: Optional[AnnotationTemplate]
    ) -> int:
        """
        Bulk insert records into pipeline_run_data table.
        Returns the number of records inserted.
        """
        if not records:
            return 0
        
        # Collect all unique usernames from records
        unique_usernames = set()
        for record in records:
            if isinstance(record, dict) and 'assignee' in record:
                assignee_value = record.get('assignee')
                if assignee_value:
                    unique_usernames.add(str(assignee_value))
        
        # Fetch all users by usernames and create mapping
        username_to_user_id = {}
        if unique_usernames:
            user_service = UserService(self.session)
            username_to_user = user_service.get_users_by_usernames(list(unique_usernames))
            # Create mapping of username (case-insensitive) to user ID
            for username in unique_usernames:
                user = username_to_user.get(username.lower())
                if user:
                    username_to_user_id[username.lower()] = user.id
                else:
                    logger.warning(f"User with username '{username}' not found")
            
        # Prepare data for bulk insert
        insert_data = []
        now = get_gmt8_now()
        for record in records:
            # Extract assignee from record if it exists
            assignee = None
            if isinstance(record, dict) and 'assignee' in record:
                assignee_value = record.get('assignee')
                # Look up user ID from username mapping
                if assignee_value:
                    assignee = username_to_user_id.get(str(assignee_value).lower())
            
            # Format template fields into {field_name: default_value, ...} structure
            formatted_template_fields = None
            if template and template.fields:
                formatted_template_fields = {}
                for field in template.fields:
                    # Handle both dict and object field types
                    if isinstance(field, dict):
                        field_id = field.get('id', '')
                        default_value = field.get('defaultValue', '')
                    else:
                        field_id = getattr(field, 'id', '')
                        default_value = getattr(field, 'defaultValue', '')
                    
                    # Skip fields that conflict with database columns
                    if field_id in ['status', 'assignee']:
                        continue
                    
                    formatted_template_fields[field_id] = default_value if default_value is not None else ""
            
            insert_data.append({
                "id": uuid.uuid4(),
                "pipeline_run_id": pipeline_run_id,
                "data_fields": record,  # Store entire JSON record
                "template_fields": formatted_template_fields,
                "assignee": assignee,  # From JSON or None
                "status": "not_started" if assignee else None,  # Set status to not_started if assigned, None if unassigned
                "created_at": now,
                "updated_at": now,
                "updated_by": self.current_user.id,
                "created_by": self.current_user.id
            })
        
        # Perform bulk insert
        stmt = insert(PipelineRunData)
        self.session.execute(stmt, insert_data)
        self.session.commit()
        
        return len(insert_data)
    
    def _save_pipeline_run(
        self,
        run_id: str,
        run_name: str,
        modality: str,
        backup_path: str,
        template: Optional[AnnotationTemplate],
        data_type: str
    ) -> PipelineRun:
        """Create and save a new pipeline run record."""
        now = get_gmt8_now()
        pipeline_run = PipelineRun(
            run_id=run_id,
            run_name=run_name,
            modality=modality,
            download_link=backup_path,
            template_id=template.id if template else None,
            data_type=data_type,
            created_by=self.current_user.id,
            updated_by=self.current_user.id,
            created_at=now,
            updated_at=now
        )
        
        self.session.add(pipeline_run)
        self.session.commit()
        self.session.refresh(pipeline_run)
        
        return pipeline_run
    
    def _save_pipeline_run_data_history(
        self,
        pipeline_run_data_record: PipelineRunData,
        changes: Dict[str, Any]
    ) -> None:
        """
        Save a history record when pipeline_run_data is updated.
        
        Args:
            pipeline_run_data_record: The updated pipeline_run_data record
            changes: Dictionary of changes made (annotated_data)
        """
        try:
            from src.data_v2.data_v2_model import PipelineRunDataHistory

            # Make a copy of changes to avoid modifying the original
            template_changes = changes.copy()
            
            # Extract status, assignee, and reviewer from changes if present
            status_value = template_changes.pop("status", pipeline_run_data_record.status)
            assignee_value = template_changes.pop("assignee", pipeline_run_data_record.assignee)
            reviewer_value = template_changes.pop("reviewer", pipeline_run_data_record.reviewer)
            
            # Convert assignee and reviewer to UUID if they are strings
            if assignee_value and isinstance(assignee_value, str):
                try:
                    assignee_value = uuid.UUID(assignee_value)
                except (ValueError, TypeError):
                    assignee_value = pipeline_run_data_record.assignee
            
            if reviewer_value and isinstance(reviewer_value, str):
                try:
                    reviewer_value = uuid.UUID(reviewer_value)
                except (ValueError, TypeError):
                    reviewer_value = pipeline_run_data_record.reviewer
            
            # If template_changes is empty, use the original record's template_fields
            if not template_changes:
                template_changes = pipeline_run_data_record.template_fields
            
            # Create history record
            history_record = PipelineRunDataHistory(
                id=uuid.uuid4(),
                pipeline_run_data_id=pipeline_run_data_record.id,
                pipeline_run_id=pipeline_run_data_record.pipeline_run_id,
                data_fields=pipeline_run_data_record.data_fields,  # Store current data_fields
                template_fields=template_changes,  # Store template field changes or original if empty
                assignee=assignee_value,
                reviewer=reviewer_value,
                status=status_value,
                created_at=pipeline_run_data_record.created_at,  # Use original record's created_at
                created_by=pipeline_run_data_record.created_by,  # Use original record's created_by
                updated_at=get_gmt8_now(),  # When this change was made
                updated_by=self.current_user.id  # Who made this change
            )
            
            # Save to database
            self.session.add(history_record)
            # Note: Don't commit here - let the calling function handle the transaction
            
            logger.info(f"Saved history record for pipeline_run_data {pipeline_run_data_record.id}")
            
        except Exception as e:
            logger.error(f"Error saving pipeline_run_data_history: {e}")
            # Don't raise - we don't want history saving to break the main operation

    def _bulk_save_pipeline_run_data_history(
        self,
        pipeline_run_id: uuid.UUID,
        record_uuids: List[uuid.UUID],
        changes: Dict[str, Any]
    ) -> None:
        """
        Bulk save history records for multiple pipeline_run_data updates.
        
        Args:
            pipeline_run_id: The pipeline run ID
            record_uuids: List of pipeline_run_data record UUIDs that were updated
            changes: Dictionary of changes made
        """
        try:
            from src.data_v2.data_v2_model import PipelineRunDataHistory

            # Fetch all the records that were updated
            records_query = select(PipelineRunData).where(
                and_(
                    PipelineRunData.pipeline_run_id == pipeline_run_id,
                    PipelineRunData.id.in_(record_uuids)
                )
            )
            updated_records = self.session.execute(records_query).all()

            # Get new values from changes if present, otherwise use current values
            assignee_value = None
            if "assignee" in changes:
                try:
                    assignee_value = uuid.UUID(changes["assignee"]) if changes["assignee"] else None
                except (ValueError, TypeError):
                    assignee_value = None
            
            reviewer_value = None
            if "reviewer" in changes:
                try:
                    reviewer_value = uuid.UUID(changes["reviewer"]) if changes["reviewer"] else None
                except (ValueError, TypeError):
                    reviewer_value = None
            
            status_value = None
            if "status" in changes:
                status_value = changes["status"]

            updated_at_value = get_gmt8_now()
            if "updated_at" in changes:
                updated_at_value = changes["updated_at"]

            updated_by_value = self.current_user.id
            if "updated_by" in changes:
                updated_at_value = changes["updated_at"]
            
            # Create history records for bulk insert
            history_records = []
            
            for row in updated_records:
                pipeline_data = row[0]  # Extract PipelineRunData from Row tuple
                
                # Use new values if provided, otherwise fall back to current pipeline_data values
                final_assignee = assignee_value if assignee_value is not None else pipeline_data.assignee
                final_reviewer = reviewer_value if reviewer_value is not None else pipeline_data.reviewer
                final_status = status_value if status_value is not None else pipeline_data.status
                
                history_record = PipelineRunDataHistory(
                    id=uuid.uuid4(),
                    pipeline_run_data_id=pipeline_data.id,
                    pipeline_run_id=pipeline_data.pipeline_run_id,
                    data_fields=pipeline_data.data_fields,  # Store current data_fields
                    template_fields=pipeline_data.template_fields,  # Store current template_fields
                    assignee=final_assignee,
                    reviewer=final_reviewer,
                    status=final_status,
                    created_at=pipeline_data.created_at,  # Use original record's created_at
                    created_by=pipeline_data.created_by,  # Use original record's created_by
                    updated_at=updated_at_value,  # When this change was made
                    updated_by=updated_by_value # Who made this change
                )
                history_records.append(history_record)
            
            # Bulk insert history records
            if history_records:
                self.session.add_all(history_records)
                logger.info(f"Bulk saved {len(history_records)} history records for pipeline_run_data updates")
            
        except Exception as e:
            logger.error(f"Error bulk saving pipeline_run_data_history: {e}")
            # Don't raise - we don't want history saving to break the main operation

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
        All JSON data will be saved to the pipeline_run_data table.
        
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
            
            # Create pipeline run first to get the ID
            backup_path = f"s3://{self.bucket_name}/{backup_key}"
            pipeline_run = self._save_pipeline_run(
                run_id=run_id,
                run_name=run_name,
                modality=modality,
                backup_path=backup_path,
                template=template,
                data_type=data_type
            )
            pipeline_run_id = pipeline_run.id
            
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
                
                # Process each JSON file and save to pipeline_run_data table
                for json_file in json_files:
                    logger.info(f"Processing file: {json_file.name}")
                    file_records = 0
                    
                    # Process file in chunks to avoid memory issues
                    for chunk in self._parse_json_file_chunks(json_file):
                        if chunk:
                            # Process chunk in smaller batches for bulk insert
                            for i in range(0, len(chunk), self.BULK_INSERT_SIZE):
                                batch = chunk[i:i + self.BULK_INSERT_SIZE]
                                inserted = self._bulk_insert_records(batch, pipeline_run_id, template)
                                total_records += inserted
                                file_records += inserted
                                
                                if total_records % 10000 == 0:
                                    logger.info(f"Progress: Saved {total_records} records so far...")
                    
                    logger.info(f"Processed file: {json_file.name} with {file_records} records")
                
                if total_records == 0:
                    raise HTTPException(status_code=400, detail="No valid data found in uploaded files")
            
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
                "processing_time_seconds": processing_time,
                "records_per_second": total_records / processing_time if processing_time > 0 else 0,
                "backup_path": backup_path,
                "message": f"Successfully saved {total_records} records to pipeline_run_data table"
            }
            
            logger.info(f"Upload completed: {result}")
            return result
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error during upload processing: {e}")
            raise HTTPException(status_code=500, detail=f"Error processing upload: {str(e)}")
    
    @newrelic.agent.function_trace()
    def get_all_pipelines(self, user_id: Optional[uuid.UUID] = None, run_id: Optional[str] = None, has_project: Optional[bool] = None) -> List[dict]:
        """Get all dataset batches from pipeline_run table, optionally filtered by user_id via pipeline_run_data.assignee, run_id, and/or project association"""
        if user_id:
            newrelic.agent.add_custom_attribute('filtered_by_user', True)
        if run_id:
            newrelic.agent.add_custom_attribute('filtered_by_run_id', True)
        if has_project is not None:
            newrelic.agent.add_custom_attribute('filtered_by_project', True)
            
        from sqlalchemy import exists
        try:
            if user_id:
                # Use EXISTS subquery to check if at least one PipelineRunData record exists with the user as assignee
                query = (
                    select(PipelineRun)
                    .where(PipelineRun.start_at.is_not(None))
                    .where(PipelineRun.start_at <= get_gmt8_now())
                    .where(
                        exists(
                            select(PipelineRunData.id)
                            .where(PipelineRunData.pipeline_run_id == PipelineRun.id)
                            .where(PipelineRunData.assignee == user_id)
                        )
                    )
                )
                if run_id:
                    query = query.where(PipelineRun.run_id == run_id)
                
                # Add project association filter
                if has_project is True:
                    query = query.where(
                        exists(
                            select(ProjectPipelineRun.id)
                            .where(ProjectPipelineRun.pipeline_run_id == PipelineRun.id)
                        )
                    )
                elif has_project is False:
                    query = query.where(
                        ~exists(
                            select(ProjectPipelineRun.id)
                            .where(ProjectPipelineRun.pipeline_run_id == PipelineRun.id)
                        )
                    )
                
                query = query.order_by(PipelineRun.created_at.desc())
            else:
                query = select(PipelineRun)
                if run_id:
                    query = query.where(PipelineRun.run_id == run_id)
                
                # Add project association filter
                if has_project is True:
                    query = query.where(
                        exists(
                            select(ProjectPipelineRun.id)
                            .where(ProjectPipelineRun.pipeline_run_id == PipelineRun.id)
                        )
                    )
                elif has_project is False:
                    query = query.where(
                        ~exists(
                            select(ProjectPipelineRun.id)
                            .where(ProjectPipelineRun.pipeline_run_id == PipelineRun.id)
                        )
                    )
                
                query = query.order_by(PipelineRun.created_at.desc())

            results = self.session.exec(query).all()
            if not results:
                return []
            
            mapped_results = []
            for row in results:
                try:
                    row_id = str(row.id) if row.id else None
                    if row_id and not row_id.endswith('u'):  # Skip invalid UUIDs
                        mapped_row = {
                            "id": row_id,
                            "run_id": row.run_id,
                            "run_name": row.run_name,
                            "modality": row.modality,
                            "template_id": str(row.template_id) if row.template_id else None,
                            "download_link": row.download_link,
                            "start_at": row.start_at.isoformat() if row.start_at else None,
                            "end_at": row.end_at.isoformat() if row.end_at else None,
                            "closed_at": row.closed_at.isoformat() if row.closed_at else None,
                            "status": self.get_pipeline_run_status(row),
                            "created_by": row.created_by,
                            "created_at": row.created_at.isoformat() if row.created_at else None,
                            "updated_by": row.updated_by,
                            "updated_at": row.updated_at.isoformat() if row.updated_at else None
                        }
                        mapped_results.append(mapped_row)
                except Exception as e:
                    print(f"Error mapping row {row}: {str(e)}")
                    continue
            return mapped_results
        except Exception as e:
            newrelic.agent.record_exception()
            logger.error(f"Error getting batches: {e}")
            raise HTTPException(status_code=500, detail=f"Error retrieving batches: {str(e)}")
    
    def get_pipeline_data(
        self,
        pipeline_run_id: uuid.UUID,
        page: int = 1,
        page_size: int = 10,
        data_type: str = "sft",
        filters: Optional[Dict[str, Any]] = None
    ) -> PipelineDataResponseV2:
        """
        Get paginated data from pipeline_run_data table for a specific pipeline run.
        
        Args:
            pipeline_run_id: The pipeline run ID (database UUID)
            page: Page number (1-based)
            page_size: Number of records per page
            data_type: Data type filter (not used in DB version but kept for compatibility)
            filters: Dictionary with filter parameters:
                - search: String to search in data_fields
                - status: Array of status values
                - assignee: Array of assignee UUIDs
                - reviewer: Array of reviewer UUIDs
                - Any other field: Array of values to filter by matching field in data_fields JSON
                
        Returns:
            PipelineDataResponseV2 with paginated data
        """
        try:
            # Build the base query - exclude soft deleted records
            query = select(PipelineRunData).where(
                and_(
                    PipelineRunData.pipeline_run_id == pipeline_run_id,
                    PipelineRunData.deleted == 0  # Only fetch active records
                )
            )

            conditions = []
            
            # Apply filters if provided
            if filters:
                # Search filter - search in data_fields JSON or by ID if UUID
                if 'search' in filters and filters['search']:
                    search_value = filters['search']
                    search_conditions = []
                    
                    # Check if search value is a valid UUID
                    try:
                        search_uuid = uuid.UUID(search_value)
                        # If it's a valid UUID, add it as an ID search condition
                        search_conditions.append(PipelineRunData.id == search_uuid)
                    except (ValueError, TypeError):
                        # Not a valid UUID, continue with text search
                        pass
                    
                    # Always add text search in data_fields
                    search_term = f"%{search_value}%"
                    search_conditions.append(
                        func.cast(PipelineRunData.data_fields, String).like(search_term)
                    )
                    
                    conditions.append(or_(*search_conditions))
                
                # Status filter - only real status values now
                if 'status' in filters and filters['status']:
                    status_list = filters['status'] if isinstance(filters['status'], list) else [filters['status']]
                    
                    if len(status_list) == 1:
                        conditions.append(PipelineRunData.status == status_list[0])
                    else:
                        conditions.append(PipelineRunData.status.in_(status_list))
                
                # Assignee filter
                if 'assignee' in filters and filters['assignee']:
                    assignee_list = filters['assignee'] if isinstance(filters['assignee'], list) else [filters['assignee']]
                    
                    # Check if "None" is in the assignee list
                    has_none = "None" in assignee_list or None in assignee_list
                    assignee_uuids = []
                    
                    for assignee in assignee_list:
                        if assignee not in ["None", None]:
                            try:
                                assignee_uuids.append(uuid.UUID(str(assignee)))
                            except (ValueError, TypeError):
                                logger.warning(f"Invalid assignee UUID: {assignee}")
                    
                    if has_none and assignee_uuids:
                        # Mix of "None" and valid UUIDs
                        conditions.append(or_(
                            PipelineRunData.assignee.is_(None),
                            PipelineRunData.assignee.in_(assignee_uuids)
                        ))
                    elif has_none:
                        # Only "None"
                        conditions.append(PipelineRunData.assignee.is_(None))
                    elif assignee_uuids:
                        # Only valid UUIDs
                        conditions.append(PipelineRunData.assignee.in_(assignee_uuids))
                
                # Reviewer filter
                if 'reviewer' in filters and filters['reviewer']:
                    reviewer_list = filters['reviewer'] if isinstance(filters['reviewer'], list) else [filters['reviewer']]
                    
                    # Check if "None" is in the reviewer list
                    has_none = "None" in reviewer_list or None in reviewer_list
                    reviewer_uuids = []
                    
                    for reviewer in reviewer_list:
                        if reviewer not in ["None", None]:
                            try:
                                reviewer_uuids.append(uuid.UUID(str(reviewer)))
                            except (ValueError, TypeError):
                                logger.warning(f"Invalid reviewer UUID: {reviewer}")
                    
                    if has_none and reviewer_uuids:
                        # Mix of "None" and valid UUIDs
                        conditions.append(or_(
                            PipelineRunData.reviewer.is_(None),
                            PipelineRunData.reviewer.in_(reviewer_uuids)
                        ))
                    elif has_none:
                        # Only "None"
                        conditions.append(PipelineRunData.reviewer.is_(None))
                    elif reviewer_uuids:
                        # Only valid UUIDs
                        conditions.append(PipelineRunData.reviewer.in_(reviewer_uuids))
                
                # Handle all other filters as JSON field filters
                # Define non-JSON fields that have their own database columns
                non_json_fields = {'search', 'status', 'assignee', 'reviewer'}
                
                # Process any remaining filters as JSON fields
                for field, field_values in filters.items():
                    if field not in non_json_fields and field_values:
                        # Ensure field_values is a list
                        field_values = field_values if isinstance(field_values, list) else [field_values]
                        
                        # Build conditions for JSON field filtering
                        json_conditions = []
                        for value in field_values:
                            # For MySQL/MariaDB, use JSON_EXTRACT to query JSON fields
                            # This creates a condition like: JSON_EXTRACT(data_fields, '$.year_level') = 'Tingkatan 4'
                            json_conditions.append(
                                func.json_extract(PipelineRunData.data_fields, f'$.{field}') == value
                            )
                        
                        if len(json_conditions) == 1:
                            conditions.append(json_conditions[0])
                        else:
                            # If multiple values, use OR to match any of them
                            conditions.append(or_(*json_conditions))
                
            # Get permission-based filters and conditions
            permission_conditions, permission_filters = self._get_permission_filters()

            # Apply permission-based filters to total count using OR
            if permission_conditions:
                conditions.append(and_(*permission_conditions))
            
            if conditions:
                query = query.where(and_(*conditions))
            
            # Get total count for pagination
            count_query = select(func.count()).select_from(query.subquery())
            total_rows = self.session.execute(count_query).scalar()
            
            # Calculate pagination
            total_pages = math.ceil(total_rows / page_size) if total_rows > 0 else 0
            offset = (page - 1) * page_size
            
            # Apply pagination and ordering
            query = query.order_by(PipelineRunData.created_at.desc()).offset(offset).limit(page_size)
            
            # Execute query
            results = self.session.execute(query).all()
            
            # Get template_id from pipeline_run for response
            pipeline_run = self.session.get(PipelineRun, pipeline_run_id)
            template_id = str(pipeline_run.template_id) if pipeline_run and pipeline_run.template_id else None
            
            # Transform results to response format
            data_items = []
            
            for row in results:
                pipeline_data = row[0]  # Extract PipelineRunData from Row tuple
                
                # Create base item dict from database fields
                item_dict = {
                    'id': str(pipeline_data.id),
                    'pipeline_run_id': str(pipeline_data.pipeline_run_id),
                    'assignee': str(pipeline_data.assignee) if pipeline_data.assignee else None,
                    'reviewer': str(pipeline_data.reviewer) if pipeline_data.reviewer else None,
                    'status': pipeline_data.status,
                    'created_at': pipeline_data.created_at,
                    'updated_at': pipeline_data.updated_at,
                    'updated_by': pipeline_data.updated_by,
                    'created_by': pipeline_data.created_by
                }
                
                # Flatten data_fields into root level
                if pipeline_data.data_fields and isinstance(pipeline_data.data_fields, dict):
                    for key, value in pipeline_data.data_fields.items():
                        # Skip fields that conflict with database columns
                        if key in ['status', 'assignee']:
                            continue
                        item_dict[key] = value
                
                # Flatten template_fields into root level
                if pipeline_data.template_fields and isinstance(pipeline_data.template_fields, dict):
                    for key, value in pipeline_data.template_fields.items():
                        # Skip fields that conflict with database columns
                        if key in ['status', 'assignee']:
                            continue
                        item_dict[key] = value
                
                # Create PipelineDataItemV2 instance which will handle field transformation
                data_item = PipelineDataItemV2(**item_dict)
                data_items.append(data_item)
            
            return PipelineDataResponseV2(
                page=page,
                page_size=page_size,
                total_rows=total_rows,
                total_pages=total_pages,
                template_id=template_id,
                data=data_items
            )
            
        except Exception as e:
            logger.error(f"Error getting pipeline data from database: {e}")
            raise HTTPException(status_code=500, detail=f"Error retrieving pipeline data: {str(e)}")
    
    def get_pipeline_stats(
        self,
        pipeline_run_id: uuid.UUID,
        filters: Optional[Dict[str, Any]] = None
    ) -> PipelineStatsResponseV2:
        """
        Get statistics for a pipeline run including status counts.
        
        This method uses optimized SQL COUNT queries with CASE statements to 
        calculate counts efficiently without loading all records into memory.
        
        Args:
            pipeline_run_id: The pipeline run ID
            filters: Optional dictionary with filter parameters:
                - search: String to search in data_fields JSON
                - status: Array of status values
                - assignee: Array of assignee UUIDs
                - reviewer: Array of reviewer UUIDs
                - Any other field: Array of values to filter by matching field in data_fields JSON
                
        Returns:
            PipelineStatsResponseV2 with total and status breakdown
        """
        try:
            # Verify pipeline run exists
            pipeline_run = self.session.get(PipelineRun, pipeline_run_id)
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run not found: {pipeline_run_id}")
            
            # Build base WHERE conditions - exclude soft deleted records
            conditions = [
                PipelineRunData.pipeline_run_id == pipeline_run_id,
                PipelineRunData.deleted == 0  # Only count active records
            ]
            
            # Apply filters if provided
            if filters:
                # Search filter - search in data_fields JSON
                if 'search' in filters and filters['search']:
                    search_term = f"%{filters['search']}%"
                    json_search_conditions = [
                        func.cast(PipelineRunData.data_fields, String).like(search_term)
                    ]
                    conditions.append(or_(*json_search_conditions))
                
                # Status filter - only real status values now
                if 'status' in filters and filters['status']:
                    status_list = filters['status'] if isinstance(filters['status'], list) else [filters['status']]
                    
                    if len(status_list) == 1:
                        conditions.append(PipelineRunData.status == status_list[0])
                    else:
                        conditions.append(PipelineRunData.status.in_(status_list))
                
                # Assignee filter
                if 'assignee' in filters and filters['assignee']:
                    assignee_uuids = []
                    assignee_list = filters['assignee'] if isinstance(filters['assignee'], list) else [filters['assignee']]
                    
                    for assignee in assignee_list:
                        try:
                            assignee_uuids.append(uuid.UUID(str(assignee)))
                        except (ValueError, TypeError):
                            logger.warning(f"Invalid assignee UUID: {assignee}")
                    
                    if assignee_uuids:
                        conditions.append(PipelineRunData.assignee.in_(assignee_uuids))
                
                # Reviewer filter
                if 'reviewer' in filters and filters['reviewer']:
                    reviewer_uuids = []
                    reviewer_list = filters['reviewer'] if isinstance(filters['reviewer'], list) else [filters['reviewer']]
                    
                    for reviewer in reviewer_list:
                        try:
                            reviewer_uuids.append(uuid.UUID(str(reviewer)))
                        except (ValueError, TypeError):
                            logger.warning(f"Invalid reviewer UUID: {reviewer}")
                    
                    if reviewer_uuids:
                        conditions.append(PipelineRunData.reviewer.in_(reviewer_uuids))
                
                # Handle all other filters as JSON field filters
                # Define non-JSON fields that have their own database columns
                non_json_fields = {'search', 'status', 'assignee', 'reviewer'}
                
                # Process any remaining filters as JSON fields
                for field, field_values in filters.items():
                    if field not in non_json_fields and field_values:
                        # Ensure field_values is a list
                        field_values = field_values if isinstance(field_values, list) else [field_values]
                        
                        # Build conditions for JSON field filtering
                        json_conditions = []
                        for value in field_values:
                            # For MySQL/MariaDB, use JSON_EXTRACT to query JSON fields
                            # This creates a condition like: JSON_EXTRACT(data_fields, '$.year_level') = 'Tingkatan 4'
                            json_conditions.append(
                                func.json_extract(PipelineRunData.data_fields, f'$.{field}') == value
                            )
                        
                        if len(json_conditions) == 1:
                            conditions.append(json_conditions[0])
                        else:
                            # If multiple values, use OR to match any of them
                            conditions.append(or_(*json_conditions))
            
            # Build optimized query using COUNT with CASE statements
            query = select(
                func.count().label('total'),
                func.sum(case((PipelineRunData.assignee.is_(None), 1), else_=0)).label('unassigned'),
                func.sum(case((PipelineRunData.assignee.is_not(None), 1), else_=0)).label('assigned'),
                func.sum(case((and_(PipelineRunData.reviewer.is_(None), PipelineRunData.status.in_(['ready_for_qa', 'annotation_complete'])), 1), else_=0)).label('unassigned_ready_for_qa'),
                func.sum(case((PipelineRunData.status == 'in_progress', 1), else_=0)).label('in_progress'),
                func.sum(case((PipelineRunData.status == 'annotation_complete', 1), else_=0)).label('annotation_complete'),
                func.sum(case((PipelineRunData.status == 'ready_for_qa', 1), else_=0)).label('ready_for_qa'),
                func.sum(case((PipelineRunData.status == 'qa_approve', 1), else_=0)).label('qa_approve'),
                func.sum(case((PipelineRunData.status == 'rework', 1), else_=0)).label('rework'),
                func.sum(case((PipelineRunData.status == 'not_started', 1), else_=0)).label('not_started')
            ).where(and_(*conditions))
            
            # Execute the optimized query
            result = self.session.execute(query).first()
            
            return PipelineStatsResponseV2(
                total=result.total or 0,
                unassigned=result.unassigned or 0,
                assigned=result.assigned or 0,
                unassigned_ready_for_qa=result.unassigned_ready_for_qa or 0,
                in_progress=result.in_progress or 0,
                annotation_complete=result.annotation_complete or 0,
                ready_for_qa=result.ready_for_qa or 0,
                qa_approve=result.qa_approve or 0,
                rework=result.rework or 0,
                not_started=result.not_started or 0
            )
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error getting pipeline stats from database: {e}")
            raise HTTPException(status_code=500, detail=f"Error retrieving pipeline stats: {str(e)}")


    def bulk_update(self, pipeline_run_id: uuid.UUID, new_assignee: Optional[str], new_reviewer: Optional[str], new_status: Optional[str], questions: List[str]) -> Dict[str, Any]:
        """
        Bulk update multiple fields for multiple records in pipeline_run_data table.
        
        Args:
            pipeline_run_id: The pipeline run ID
            new_assignee: The new assignee UUID as string (optional)
            new_reviewer: The new reviewer UUID as string (optional)
            new_status: The new status as string (optional)
            questions: List of record IDs (primary keys from pipeline_run_data.id) to update
        
        Returns:
            Dict with success status and number of updated records
        """
        try:
            # Convert record IDs to UUIDs
            record_uuids = []
            for record_id in questions:
                try:
                    record_uuids.append(uuid.UUID(record_id))
                except ValueError:
                    raise HTTPException(status_code=400, detail=f"Invalid record ID format: {record_id}")
            
            # Build update values dict
            update_values = {
                "updated_at": get_gmt8_now(),
                "updated_by": self.current_user.id
            }

            # Add fields to update if provided
            if new_assignee is not None:
                try:
                    assignee_uuid = uuid.UUID(new_assignee)
                    update_values["assignee"] = assignee_uuid
                except ValueError:
                    raise HTTPException(status_code=400, detail=f"Invalid assignee UUID format: {new_assignee}")
            
            if new_reviewer is not None:
                try:
                    reviewer_uuid = uuid.UUID(new_reviewer)
                    update_values["reviewer"] = reviewer_uuid
                except ValueError:
                    raise HTTPException(status_code=400, detail=f"Invalid reviewer UUID format: {new_reviewer}")
                    
            if new_status is not None:
                if new_status == "unassigned":
                    # "unassigned" is not a real status but means clearing the assignee
                    update_values["assignee"] = None
                    update_values["status"] = None  # Clear status too
                else:
                    update_values["status"] = new_status
            
            # Build the update query
            stmt = (
                update(PipelineRunData)
                .where(
                    and_(
                        PipelineRunData.pipeline_run_id == pipeline_run_id,
                        PipelineRunData.id.in_(record_uuids)
                    )
                )
                .values(**update_values)
            )
            
            # Execute the update
            result = self.session.execute(stmt)
            updated_count = result.rowcount
            
            # Prepare changes dict for history
            changes = {}
            if new_assignee is not None:
                changes["assignee"] = new_assignee
            if new_reviewer is not None:
                changes["reviewer"] = new_reviewer
            if new_status is not None:
                changes["status"] = new_status
            
            # Save history for all updated records
            if updated_count > 0 and changes:
                self._bulk_save_pipeline_run_data_history(pipeline_run_id, record_uuids, changes)
            
            # Commit the transaction
            self.session.commit()
            
            updated_fields = []
            if new_assignee is not None:
                updated_fields.append("assignee")
            if new_reviewer is not None:
                updated_fields.append("reviewer")
            if new_status is not None:
                updated_fields.append("status")
            
            logger.info(f"Bulk updated {', '.join(updated_fields)} for {updated_count} records in pipeline {pipeline_run_id}")
            
            return {
                "success": True,
                "message": f"Successfully updated {', '.join(updated_fields)} for {updated_count} records",
                "updated_count": updated_count
            }
            
        except HTTPException:
            self.session.rollback()
            raise
        except Exception as e:
            self.session.rollback()
            logger.error(f"Error bulk updating fields: {e}")
            raise HTTPException(status_code=500, detail=f"Error updating fields: {str(e)}")
    
    def bulk_delete_questions(self, pipeline_run_id: uuid.UUID, question_ids: List[str]) -> int:
        """
        Bulk soft delete multiple questions from pipeline_run_data table by setting deleted=1.
        
        Args:
            pipeline_run_id: The pipeline run ID
            question_ids: List of record IDs (primary keys from pipeline_run_data.id) to soft delete
        
        Returns:
            Number of soft deleted records
        """
        try:
            # Check permission
            if not self.current_user:
                raise HTTPException(status_code=401, detail="Authentication required")
            
            # Convert record IDs to UUIDs
            record_uuids = []
            for record_id in question_ids:
                try:
                    record_uuids.append(uuid.UUID(record_id))
                except ValueError:
                    raise HTTPException(status_code=400, detail=f"Invalid record ID format: {record_id}")
            
            # Verify pipeline run exists
            pipeline_run = self.session.get(PipelineRun, pipeline_run_id)
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run not found: {pipeline_run_id}")
            
            # Build update query to set deleted=1
            stmt = (
                update(PipelineRunData)
                .where(
                    and_(
                        PipelineRunData.pipeline_run_id == pipeline_run_id,
                        PipelineRunData.id.in_(record_uuids),
                        PipelineRunData.deleted == 0  # Only soft delete active records
                    )
                )
                .values(
                    deleted=1,
                    updated_at=get_gmt8_now(),
                    updated_by=self.current_user.id
                )
            )
            
            # Execute the update
            result = self.session.execute(stmt)
            deleted_count = result.rowcount
            
            # Commit the transaction
            self.session.commit()
            
            logger.info(f"Bulk soft deleted {deleted_count} records from pipeline {pipeline_run_id}")
            
            return deleted_count
            
        except HTTPException:
            self.session.rollback()
            raise
        except Exception as e:
            self.session.rollback()
            logger.error(f"Error bulk soft deleting questions: {e}")
            raise HTTPException(status_code=500, detail=f"Error soft deleting questions: {str(e)}")

    def bulk_delete_by_criteria(
        self, 
        pipeline_run_id: uuid.UUID,
        status_filter: Optional[List[str]] = None, 
        unassigned: Optional[bool] = None
    ) -> int:
        """
        Delete records from pipeline_run_data table based on filter criteria for a specific pipeline.
        
        This method allows deleting records based on:
        - status: Records with specified status values (using SQL IN clause)
        - unassigned: Records where assignee is null or empty
        
        Args:
            pipeline_run_id: The pipeline run ID to filter records by
            status_filter: Optional list of status values to filter by
            unassigned: Optional boolean to filter for records where assignee is null/empty
        
        Returns:
            Number of deleted records
        """
        try:
            # Check permission
            if not self.current_user:
                raise HTTPException(status_code=401, detail="Authentication required")
            
            # Verify pipeline run exists
            pipeline_run = self.session.get(PipelineRun, pipeline_run_id)
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run not found: {pipeline_run_id}")
            
            # Build WHERE conditions - base conditions that always apply
            base_conditions = [
                PipelineRunData.pipeline_run_id == pipeline_run_id,
                PipelineRunData.deleted == 0  # Only delete active records
            ]
            
            # Build filter conditions - these will be OR'd together if both are provided
            filter_conditions = []
            
            if status_filter:
                # Filter by status values using IN clause
                filter_conditions.append(PipelineRunData.status.in_(status_filter))
            
            if unassigned is True:
                # Filter for records where assignee is null
                filter_conditions.append(PipelineRunData.assignee.is_(None))
            
            # Combine conditions: base conditions AND (filter condition 1 OR filter condition 2)
            if len(filter_conditions) == 1:
                final_conditions = base_conditions + filter_conditions
            elif len(filter_conditions) > 1:
                # Use OR between filter conditions when both status and unassigned are provided
                final_conditions = base_conditions + [or_(*filter_conditions)]
            else:
                final_conditions = base_conditions
            
            # Build delete query
            stmt = (
                update(PipelineRunData)
                .where(and_(*final_conditions))
                .values(
                    deleted=1,
                    updated_at=get_gmt8_now(),
                    updated_by=self.current_user.id
                )
            )
            
            # Execute the delete
            result = self.session.execute(stmt)
            deleted_count = result.rowcount
            
            # Commit the transaction
            self.session.commit()
            
            logger.info(f"Bulk deleted {deleted_count} records from pipeline {pipeline_run_id} with criteria: status={status_filter}, unassigned={unassigned}")
            
            return deleted_count
            
        except HTTPException:
            self.session.rollback()
            raise
        except Exception as e:
            self.session.rollback()
            logger.error(f"Error bulk deleting by criteria: {e}")
            raise HTTPException(status_code=500, detail=f"Error deleting records by criteria: {str(e)}")
    
    def get_pipeline_run_annotator_stats(self, pipeline_run_id: uuid.UUID) -> List[Dict[str, Any]]:
        """
        Get annotator statistics for a pipeline run by user_id.
        Returns stats for each annotator including counts by status and completion rate.
        Retrieves data from the pipeline_run_data table (database) using SQL aggregation for optimal performance.
        
        Args:
            pipeline_run_id: The pipeline run ID (database UUID)
            
        Returns:
            List of dictionaries with annotator stats
        """
        try:
            # Get pipeline run information
            pipeline_run = self.session.get(PipelineRun, pipeline_run_id)
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run not found: {pipeline_run_id}")
            
            # Use SQL aggregation to count records by assignee and status - much more efficient
            
            query = select(
                PipelineRunData.assignee,
                func.count().label('total'),
                func.sum(case((PipelineRunData.status == 'not_started', 1), else_=0)).label('not_started'),
                func.sum(case((PipelineRunData.status == 'in_progress', 1), else_=0)).label('in_progress'),
                func.sum(case((PipelineRunData.status == 'annotation_complete', 1), else_=0)).label('annotation_complete'),
                func.sum(case((PipelineRunData.status == 'ready_for_qa', 1), else_=0)).label('ready_for_qa'),
                func.sum(case((PipelineRunData.status == 'qa_approve', 1), else_=0)).label('qa_approve'),
                func.sum(case((PipelineRunData.status == 'rework', 1), else_=0)).label('rework')
            ).where(
                PipelineRunData.pipeline_run_id == pipeline_run_id,
                PipelineRunData.assignee.is_not(None),  # Only records with assignees
                PipelineRunData.deleted == 0  # Only count active records
            ).group_by(PipelineRunData.assignee)
            
            results = self.session.execute(query).all()
            
            if not results:
                logger.info("No annotator assignments found for this pipeline run")
                return []
            
            # Get user information service
            from src.user.user_service import UserService
            user_service = UserService(self.session)
            
            # Build annotator stats from aggregated results
            annotator_stats = []
            
            for row in results:
                assignee_str = str(row.assignee)
                
                # Get user name
                try:
                    user = user_service.get_user(row.assignee)
                    user_name = user.name if user else f"User {assignee_str}"
                except:
                    user_name = f"User {assignee_str}"
                
                # Calculate completion rate
                total = int(row.total or 0)
                completed = int(row.annotation_complete or 0)
                completion_rate = round(completed / total, 4) if total > 0 else 0.0
                
                stats = {
                    'id': assignee_str,
                    'name': user_name,
                    'not_started': int(row.not_started or 0),
                    'in_progress': int(row.in_progress or 0),
                    'annotation_complete': int(row.annotation_complete or 0),
                    'ready_for_qa': int(row.ready_for_qa or 0),
                    'qa_approve': int(row.qa_approve or 0),
                    'rework': int(row.rework or 0),
                    'unassigned': 0,  # Always 0 for annotators since they have assigned questions
                    'total': total,
                    'completion_rate': completion_rate
                }
                
                annotator_stats.append(stats)
            
            logger.info(f"Generated annotator stats for {len(annotator_stats)} annotators using SQL aggregation")
            return annotator_stats
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error getting pipeline run annotator stats: {e}")
            raise HTTPException(status_code=500, detail=f"Error getting annotator stats: {str(e)}")
    
    def update_pipeline_status(self, pipeline_uuid: uuid.UUID, status: int) -> dict:
        """Update the status of a pipeline_run"""
        try:
            from datetime import timezone
            query = select(PipelineRun).where(PipelineRun.id == pipeline_uuid)
            pipeline_run = self.session.exec(query).first()
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run with id {pipeline_uuid} not found")
            pipeline_run.status = status
            pipeline_run.updated_at = datetime.now(timezone.utc)
            self.session.add(pipeline_run)
            self.session.commit()
            self.session.refresh(pipeline_run)
            return {
                "id": str(pipeline_run.id),
                "status": pipeline_run.status,
                "updated_at": pipeline_run.updated_at.isoformat()
            }
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error updating pipeline status: {e}")
            self.session.rollback()
            raise HTTPException(status_code=500, detail=f"Failed to update pipeline status: {str(e)}")
    
    def update_pipeline_date_field(self, pipeline_uuid: uuid.UUID, fields: Dict[str, Optional[datetime]]) -> dict:
        """
        Update one or more date fields of a pipeline_run in a single transaction
        
        Args:
            pipeline_uuid: The pipeline run ID
            fields: Dictionary with field names as keys and values (datetime or UUID, or None to clear)
                   Valid keys: start_at, end_at, close_at, template_id
            
        Returns:
            Dictionary with update results
        """
        try:
            from datetime import timezone
            query = select(PipelineRun).where(PipelineRun.id == pipeline_uuid)
            pipeline_run = self.session.exec(query).first()
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run with id {pipeline_uuid} not found")
            
            # Validate and update fields
            valid_fields = {"start_at", "end_at", "close_at", "template_id"}
            updated_fields = {}
            
            for field, value in fields.items():
                if field not in valid_fields:
                    raise HTTPException(status_code=400, detail=f"Invalid field: {field}")
                
                # Update the field
                if field == "start_at":
                    pipeline_run.start_at = value
                elif field == "end_at":
                    pipeline_run.end_at = value
                elif field == "close_at":
                    pipeline_run.closed_at = value
                elif field == "template_id":
                    pipeline_run.template_id = value
                
                # Format the updated value for response
                if field == "template_id":
                    updated_fields[field] = str(value) if value else None
                else:
                    updated_fields[field] = value.isoformat() if value else None
            
            # Update metadata
            pipeline_run.updated_at = get_gmt8_now()
            pipeline_run.updated_by = str(self.current_user.id)
            
            self.session.add(pipeline_run)
            self.session.commit()
            self.session.refresh(pipeline_run)
            
            return {
                "id": str(pipeline_run.id),
                "updated_fields": updated_fields,
                "updated_at": pipeline_run.updated_at.isoformat()
            }
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error updating pipeline date fields: {e}")
            self.session.rollback()
            raise HTTPException(status_code=500, detail=f"Failed to update pipeline date fields: {str(e)}")
    
    def update_pipeline_name(self, pipeline_uuid: uuid.UUID, run_name: str) -> dict:
        """Update the name of a pipeline run"""
        try:
            from datetime import timezone
            query = select(PipelineRun).where(PipelineRun.id == pipeline_uuid)
            pipeline_run = self.session.exec(query).first()
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run with id {pipeline_uuid} not found")
            pipeline_run.run_name = run_name
            pipeline_run.updated_at = datetime.now(timezone.utc)
            pipeline_run.updated_by = str(self.current_user.id)
            self.session.add(pipeline_run)
            self.session.commit()
            self.session.refresh(pipeline_run)
            return {
                "id": str(pipeline_run.id),
                "run_id": pipeline_run.run_id,
                "run_name": pipeline_run.run_name,
                "updated_at": pipeline_run.updated_at.isoformat()
            }
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error updating pipeline name: {e}")
            self.session.rollback()
            raise HTTPException(status_code=500, detail=f"Failed to update pipeline name: {str(e)}")
    
    def update_pipeline_template(self, pipeline_run_id: uuid.UUID, template_id: str | None) -> dict:
        """
        Update the template_id of a pipeline run.
        
        Args:
            pipeline_run_id: The pipeline run ID (UUID)
            template_id: The new template ID (string, can be None)
            
        Returns:
            Updated pipeline run information with id, run_id, template_id, and updated_at
        """
        try:
            from datetime import timezone
            
            # Find the pipeline run to update
            query = select(PipelineRun).where(PipelineRun.id == pipeline_run_id)
            pipeline_run = self.session.exec(query).first()
            
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run with id {pipeline_run_id} not found")
            
            # Update template_id
            pipeline_run.template_id = uuid.UUID(template_id) if template_id else None
            pipeline_run.updated_at = datetime.now(timezone.utc)
            pipeline_run.updated_by = str(self.current_user.id)
            
            # Commit the changes
            self.session.add(pipeline_run)
            self.session.commit()
            self.session.refresh(pipeline_run)
            
            return {
                "id": str(pipeline_run.id),
                "run_id": pipeline_run.run_id,
                "template_id": str(pipeline_run.template_id) if pipeline_run.template_id else None,
                "updated_at": pipeline_run.updated_at.isoformat()
            }
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error updating pipeline template: {e}")
            self.session.rollback()
            raise HTTPException(status_code=500, detail=f"Failed to update pipeline template: {str(e)}")
    
    def annotate_data(self, question_id: str, annotated_data: Dict[str, Any]) -> dict:
        """
        Update pipeline_run_data record with template field values.
        
        Args:
            question_id: The pipeline_run_data.id value (as string)
            annotated_data: Dictionary containing all template field values
            
        Returns:
            Success response with update record ID
        """
        try:
            from datetime import timezone
            from src.data_v2.data_v2_schema import AnnotateDataResponseV2
            
            # Convert string ID to UUID
            try:
                question_uuid = uuid.UUID(question_id)
            except ValueError:
                logger.error(f"Invalid UUID format for question_id: {question_id}")
                raise HTTPException(status_code=400, detail=f"Invalid UUID format for question_id: {question_id}")
            
            # Find the record to update
            query = select(PipelineRunData).where(PipelineRunData.id == question_uuid)
            record = self.session.exec(query).first()

            if not record:
                logger.error(f"Record with id {question_id} not found in database")
                raise HTTPException(status_code=404, detail=f"Record with id {question_id} not found")
            
            # Get the pipeline run to check its status
            pipeline_run = self.session.get(PipelineRun, record.pipeline_run_id)
            if not pipeline_run:
                logger.error(f"Pipeline run not found for record {question_id}")
                raise HTTPException(status_code=404, detail="Pipeline run not found")
            
            # Check if record status is ready_for_qa or qa_approved, or if record is deleted
            # Allow QA users to edit records in ready_for_qa or qa_approve status
            can_edit_qa_status = self._user_has_qa_permission()
            
            # Check if pipeline run is IN_PROGRESS
            pipeline_status = self.get_pipeline_run_status(pipeline_run)
            if pipeline_status != "IN_PROGRESS" and not can_edit_qa_status:
                logger.error(f"Cannot update record {question_id}: pipeline run status is {pipeline_status}")
                raise HTTPException(status_code=403, detail=f"Cannot update record: pipeline run is not in progress (current status: {pipeline_status})")
            
            if record.deleted == 1:
                logger.error(f"Cannot update record with id {question_id}: record is deleted")
                raise HTTPException(status_code=403, detail=f"Cannot update deleted records")
            
            if record.status in ('ready_for_qa', 'qa_approve') and not can_edit_qa_status:
                logger.error(f"Cannot update record with id {question_id}: status is {record.status} and user lacks QA permissions")
                raise HTTPException(status_code=403, detail=f"Cannot update record in status '{record.status}' without QA permissions")
            
            # Extract status and assignee from annotated_data for separate handling
            status_value = annotated_data.pop("status", None) if "status" in annotated_data else None
            assignee_value = annotated_data.pop("assignee", None) if "assignee" in annotated_data else None
            
            # Replace template_fields entirely with annotated_data (excluding status and assignee)
            record.template_fields = annotated_data.copy()
            
            # Update status if provided (separate column)
            if status_value is not None:
                record.status = status_value
            
            # Update assignee if provided (separate column)
            if assignee_value is not None:
                if assignee_value:
                    try:
                        # Convert assignee string to UUID
                        record.assignee = uuid.UUID(assignee_value)
                        # If status is None (unassigned) and assignee is being set, change status to not_started
                        if record.status is None:
                            record.status = "not_started"
                    except ValueError:
                        raise HTTPException(status_code=400, detail=f"Invalid UUID format for assignee: {assignee_value}")
                else:
                    record.assignee = None
            
            # Update metadata
            record.updated_at = datetime.now(timezone.utc)
            record.updated_by = self.current_user.id
            
            # Save history before committing
            self._save_pipeline_run_data_history(record, annotated_data)
            
            # Commit the changes
            self.session.add(record)
            self.session.commit()
            self.session.refresh(record)
            
            return AnnotateDataResponseV2(
                success=True,
                message="Annotation updated successfully",
                update_id=str(record.id)
            )
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error in annotate_data: {e}")
            self.session.rollback()
            raise HTTPException(status_code=500, detail=f"Failed to annotate data: {str(e)}")
    
    def allocate_annotators_to_pipeline_run(self, annotator_assignments: Dict[str, int], pipeline_run_id: uuid.UUID) -> Dict[str, Any]:
        """
        Allocate annotators to a pipeline run by randomly updating assignee in pipeline_run_data table.
        
        Args:
            annotator_assignments: Dictionary mapping user_uuid to number of questions
            pipeline_run_id: The pipeline run ID (database UUID)
            
        Returns:
            Dictionary with allocation results
        """
        try:
            from datetime import timezone
            import random
            
            # Verify pipeline run exists
            pipeline_run = self.session.query(PipelineRun).filter(
                PipelineRun.id == pipeline_run_id
            ).first()
            
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run not found: {pipeline_run_id}")
            
            # Get all unassigned questions for this pipeline run (assignee is NULL) - exclude soft deleted
            unassigned_query = select(PipelineRunData).where(
                and_(
                    PipelineRunData.pipeline_run_id == pipeline_run_id,
                    PipelineRunData.assignee == None,
                    PipelineRunData.deleted == 0  # Only fetch active records
                )
            )
            unassigned_records = self.session.exec(unassigned_query).all()
            
            if not unassigned_records:
                return {
                    "success": True,
                    "message": "No unassigned questions available",
                    "total_assigned": 0,
                    "assignments": {}
                }
            
            # Convert to list and shuffle for random selection
            unassigned_list = list(unassigned_records)
            random.shuffle(unassigned_list)
            
            # Track assignments made
            assignments_made = {}
            total_assigned = 0
            current_index = 0
            
            # Process each annotator assignment
            for user_uuid_str, count in annotator_assignments.items():
                if current_index >= len(unassigned_list):
                    break
                
                # Validate user UUID
                try:
                    user_uuid = uuid.UUID(user_uuid_str)
                except ValueError:
                    logger.warning(f"Invalid UUID format for user: {user_uuid_str}")
                    continue
                
                # Determine how many questions we can actually assign
                available = len(unassigned_list) - current_index
                to_assign = min(count, available)
                
                if to_assign == 0:
                    continue
                
                # Select random questions for this user
                selected_records = unassigned_list[current_index:current_index + to_assign]
                current_index += to_assign
                
                # Update the records
                record_ids = []
                for record in selected_records:
                    record.assignee = user_uuid
                    record.status = 'not_started'  # Set status to not_started when assigning
                    record.updated_at = datetime.now(timezone.utc)
                    record.updated_by = self.current_user.id
                    self.session.add(record)
                    record_ids.append(str(record.id))
                
                assignments_made[user_uuid_str] = {
                    "requested": count,
                    "assigned": to_assign,
                    "record_ids": record_ids
                }
                total_assigned += to_assign
            
            # Commit all changes
            self.session.commit()
            
            logger.info(f"Successfully allocated {total_assigned} questions to {len(assignments_made)} annotators")
            
            return {
                "success": True,
                "message": f"Successfully allocated {total_assigned} questions",
                "total_assigned": total_assigned,
                "total_unassigned_before": len(unassigned_list),
                "assignments": assignments_made
            }
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error allocating annotators: {e}")
            self.session.rollback()
            raise HTTPException(status_code=500, detail=f"Failed to allocate annotators: {str(e)}")


    def get_run_id_by_pipeline_id(self, pipeline_id: uuid.UUID) -> str:
        """
        Get the run_id string from a pipeline UUID.
        
        Args:
            pipeline_id: The pipeline run UUID
            
        Returns:
            The run_id string
            
        Raises:
            HTTPException: If pipeline not found
        """
        try:
            pipeline = self.session.get(PipelineRun, pipeline_id)
            if not pipeline:
                raise HTTPException(status_code=404, detail=f"Pipeline with id {pipeline_id} not found")
            return pipeline.run_id
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error getting run_id for pipeline {pipeline_id}: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to get run_id: {str(e)}")

    def delete_pipeline_run(self, pipeline_run_id: uuid.UUID) -> bool:
        """
        Delete a pipeline run and all associated data from MySQL tables only.
        
        This function deletes from:
        - pipeline_run_data_history (child records first)
        - pipeline_run_data (child records)
        - pipeline_run (parent record)
        
        Args:
            pipeline_run_id: The pipeline run ID (UUID)
            
        Returns:
            bool: True if deletion was successful
            
        Raises:
            HTTPException: If pipeline not found or deletion fails
        """
        try:
            from src.data_v2.data_v2_model import PipelineRunDataHistory
            
            # Check if pipeline run exists
            pipeline_run = self.session.get(PipelineRun, pipeline_run_id)
            if not pipeline_run:
                return False
            
            # Delete from pipeline_run_data_history first (foreign key constraints)
            history_query = select(PipelineRunDataHistory).where(
                PipelineRunDataHistory.pipeline_run_id == pipeline_run_id
            )
            history_records = self.session.exec(history_query).all()
            for record in history_records:
                self.session.delete(record)
            
            # Delete from pipeline_run_data
            data_query = select(PipelineRunData).where(
                PipelineRunData.pipeline_run_id == pipeline_run_id
            )
            data_records = self.session.exec(data_query).all()
            for record in data_records:
                self.session.delete(record)
            
            # Finally delete the pipeline_run record
            self.session.delete(pipeline_run)
            
            # Commit all deletions
            self.session.commit()
            
            logger.info(f"Successfully deleted pipeline run {pipeline_run_id} and all associated data")
            return True
            
        except Exception as e:
            logger.error(f"Error deleting pipeline run {pipeline_run_id}: {e}")
            self.session.rollback()
            raise HTTPException(status_code=500, detail=f"Failed to delete pipeline run: {str(e)}")
    
    def get_pipeline_run_data_history(self, pipeline_run_data_id: UUID) -> List[Dict[str, Any]]:
        """
        Get edit history for a specific pipeline_run_data record from the history table.
        
        Args:
            pipeline_run_data_id: The pipeline run data ID (UUID)
            
        Returns:
            List of edit history records in the requested format
        """
        try:
            from src.data_v2.data_v2_model import PipelineRunDataHistory
            from src.data_v2.data_v2_schema import PipelineRunDataHistoryItem
            
            logger.info(f"Getting edit history for pipeline_run_data_id: {pipeline_run_data_id}")
            
            # Query the history table for all records matching the pipeline_run_data_id
            history_query = select(PipelineRunDataHistory).where(
                PipelineRunDataHistory.pipeline_run_data_id == pipeline_run_data_id
            ).order_by(PipelineRunDataHistory.updated_at.asc())  # Chronological order
            
            history_records = self.session.exec(history_query).all()
            
            if not history_records:
                logger.info(f"No history found for pipeline_run_data_id: {pipeline_run_data_id}")
                # Return empty list
                return []
            
            # Transform history records to response format
            history_items = []
            for record in history_records:
                # Transform template_fields to edit_log format
                edit_log_items = []
                
                # Add assignee, reviewer and status from the history record
                if record.assignee is not None:
                    edit_log_items.append({"field": "assignee", "value": str(record.assignee)})
                if record.reviewer is not None:
                    edit_log_items.append({"field": "reviewer", "value": str(record.reviewer)})
                if record.status is not None:
                    edit_log_items.append({"field": "status", "value": record.status})
                
                # Add all fields from template_fields
                if record.template_fields:
                    for field_key, field_value in record.template_fields.items():
                        edit_log_items.append({"field": field_key, "value": field_value})
                
                # Convert to JSON string
                edit_log = json.dumps(edit_log_items)
                
                history_item = PipelineRunDataHistoryItem(
                    id=str(record.id),
                    pipeline_run_id=str(record.pipeline_run_id),
                    internal_uuid=str(record.pipeline_run_data_id),  # Map pipeline_run_data_id to internal_uuid
                    edit_log=edit_log,  # Formatted edit log as JSON string
                    updated_at=record.updated_at.isoformat() if record.updated_at else "",  # Use updated_at as created_at
                    updated_by=str(record.updated_by)  # Use updated_by as created_by
                )
                history_items.append(history_item.dict())
            
            logger.info(f"Found {len(history_items)} history records for pipeline_run_data_id: {pipeline_run_data_id}")
            
            return history_items
            
        except Exception as e:
            logger.error(f"Error getting pipeline_run_data history: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to get edit history: {str(e)}")

    def assign_qa_reviewers(self, qa_assignments: Dict[str, int], pipeline_run_id: UUID) -> Dict[str, Any]:
        """
        Assign QA reviewers to pipeline run data records.
        
        This method updates the reviewer field for a random selection of records
        where status is 'annotation_complete'.
        
        Args:
            qa_assignments: Dictionary mapping user_uuid to number of records to assign
            pipeline_run_id: The pipeline run ID
            
        Returns:
            Dictionary with success status and number of updated records
        """
        try:
            total_updated = 0
            
            for user_uuid, count in qa_assignments.items():
                if count <= 0:
                    continue
                    
                # Convert user_uuid string to UUID if needed
                try:
                    reviewer_uuid = UUID(user_uuid)
                except ValueError:
                    logger.error(f"Invalid user UUID: {user_uuid}")
                    continue
                
                # Get random records with status 'annotation_complete' or 'ready_for_qa' and no reviewer assigned - exclude soft deleted
                statement = select(PipelineRunData).where(
                    and_(
                        PipelineRunData.pipeline_run_id == pipeline_run_id,
                        PipelineRunData.status.in_(['annotation_complete', 'ready_for_qa']),
                        PipelineRunData.reviewer.is_(None),
                        PipelineRunData.deleted == 0  # Only fetch active records
                    )
                )
                
                available_records = self.session.exec(statement).all()
                
                if not available_records:
                    logger.warning(f"No available records with status 'annotation_complete' for pipeline {pipeline_run_id}")
                    continue
                
                # Randomly select records up to the requested count
                records_to_assign = random.sample(
                    available_records, 
                    min(count, len(available_records))
                )
                
                # Update the selected records and save history for each
                for record in records_to_assign:
                    record.reviewer = reviewer_uuid
                    record.status = "ready_for_qa"
                    record.updated_at = get_gmt8_now()
                    record.updated_by = self.current_user.id
                    
                    # Save history for this record
                    changes = {
                        "reviewer": str(reviewer_uuid),
                        "status": "ready_for_qa"
                    }
                    self._save_pipeline_run_data_history(record, changes)
                    
                    self.session.add(record)
                    total_updated += 1
                    
                logger.info(f"Assigned {len(records_to_assign)} records to reviewer {user_uuid}")
            
            # Commit all changes
            self.session.commit()
            
            return {
                "success": True,
                "message": f"Successfully assigned {total_updated} records to QA reviewers",
                "updated_records": total_updated
            }
            
        except Exception as e:
            self.session.rollback()
            logger.error(f"Error assigning QA reviewers: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to assign QA reviewers: {str(e)}")

    def download(self, pipeline_run_id: uuid.UUID):
        pipeline_run = self.session.query(PipelineRun).filter(PipelineRun.id == pipeline_run_id).first()
        if not pipeline_run:
            return None, None
        run_id = pipeline_run.run_id
        run_name = pipeline_run.run_name
        folder_prefix = f"upload/sft/{run_id}/"  # Note the trailing slash
        file_manager = FileManager(disk="deltalake", storage_type=Config.FILE_STORAGE_TYPE)
        zip_buffer = io.BytesIO()
        with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
            if file_manager.storage_type == "local":
                folder_path = file_manager.base_dir / folder_prefix
                if not folder_path.exists():
                    return None, None
                for file_path in folder_path.glob("**/*"):
                    if file_path.is_file():
                        with open(file_path, "rb") as f:
                            zip_file.writestr(str(file_path.relative_to(folder_path)), f.read())
                # Always return a ZIP, even if empty
            else:
                # MinIO: list all objects with the prefix
                objects = list(file_manager.minio_client.list_objects(
                    bucket_name=file_manager.disk,
                    prefix=folder_prefix,
                    recursive=True
                ))
                for obj in objects:
                    minio_obj = file_manager.minio_client.get_object(file_manager.disk, obj.object_name)
                    try:
                        data = minio_obj.read()
                    finally:
                        minio_obj.close()
                        minio_obj.release_conn()
                    arcname = obj.object_name[len(folder_prefix):]
                    zip_file.writestr(arcname, data)
                # Always return a ZIP, even if empty
        zip_buffer.seek(0)
        zip_filename = f"{run_name or run_id}_raw.zip"
        return zip_filename, zip_buffer.getvalue()
    
    def get_pipeline_by_id(self, pipeline_run_id: uuid.UUID) -> PipelineDetailsResponse:
        """
        Get detailed information about a pipeline run including metadata and statistics.
        
        Args:
            pipeline_run_id: The ID of the pipeline run
            
        Returns:
            PipelineDetailsResponse with full pipeline details
            
        Raises:
            HTTPException: If pipeline run not found
        """
        try:
            # Get the pipeline run
            pipeline_run = self.session.get(PipelineRun, pipeline_run_id)
            if not pipeline_run:
                raise HTTPException(status_code=404, detail=f"Pipeline run not found: {pipeline_run_id}")
            
            # Get the pipeline status
            status = self.get_pipeline_run_status(pipeline_run)
            
            # Get the full template object if template_id exists
            template_obj = None
            if pipeline_run.template_id:
                template = self.session.get(AnnotationTemplate, pipeline_run.template_id)
                if template:
                    # Convert template model to dict for response
                    template_obj = {
                        "id": str(template.id),
                        "name": template.name,
                        "description": template.description,
                        "fields": template.fields,
                        "created_by": template.created_by,
                        "created_at": str(template.created_at) if template.created_at else None,
                        "updated_by": template.updated_by,
                        "updated_at": str(template.updated_at) if template.updated_at else None
                    }
            
            # Build base conditions for counting total records
            conditions = [
                PipelineRunData.pipeline_run_id == pipeline_run_id,
                PipelineRunData.deleted == 0
            ]

            # Get permission-based filters and conditions
            permission_conditions, filters = self._get_permission_filters()
            
            # Apply permission-based filters to total count using OR
            if permission_conditions:
                conditions.append(and_(*permission_conditions))
            
            # Count total records with filters applied
            total_records_stmt = select(func.count(PipelineRunData.id)).where(
                and_(*conditions)
            )
            total_records = self.session.exec(total_records_stmt).first() or 0
            
            # Get statistics for the pipeline with the same filters
            stats = None
            try:
                stats = self.get_pipeline_stats(pipeline_run_id, filters)
            except Exception as e:
                logger.warning(f"Failed to get pipeline stats: {str(e)}")
                # Stats are optional, continue without them
            
            # Build the response
            response = PipelineDetailsResponse(
                id=str(pipeline_run.id),
                run_id=pipeline_run.run_id,
                run_name=pipeline_run.run_name,
                modality=pipeline_run.modality,
                data_type=pipeline_run.data_type,
                template_id=str(pipeline_run.template_id) if pipeline_run.template_id else None,
                template=template_obj,
                download_link=pipeline_run.download_link,
                status=status,
                start_at=pipeline_run.start_at,
                end_at=pipeline_run.end_at,
                closed_at=pipeline_run.closed_at,
                created_by=pipeline_run.created_by,
                created_at=pipeline_run.created_at,
                updated_by=pipeline_run.updated_by,
                updated_at=pipeline_run.updated_at,
                total_records=total_records,
                stats=stats
            )
            
            return response
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error getting pipeline details: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Error retrieving pipeline details: {str(e)}")
