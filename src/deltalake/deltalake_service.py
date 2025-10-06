import boto3
from botocore.exceptions import ClientError, BotoCoreError
from src.config import Config
from deltalake.writer import write_deltalake
from deltalake import DeltaTable
import newrelic.agent
import pandas as pd
import io
import uuid
import psutil
import os
from uuid import UUID
from fastapi import HTTPException
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from src.data_v2.data_v2_model import PipelineRun
from sqlmodel import Session, select, update
from src.utils.db import get_session
from typing import List
from src.annotationTemplate.annotationTemplate_model import AnnotationTemplate
from src.dataset.dataset_schema import BatchDatumText, BatchDatumVisual, BatchDatumAudio
import zipfile
import tempfile
from pathlib import Path
from io import BytesIO
from src.user.user_service import UserService
from src.user.user_model import User

class DeltalakeService:
    def __init__(self, session: Session, current_user: User):
        self.session = session
        self.current_user = current_user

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

        self.s3=boto3.client("s3", **self.minio_config)

        self.bucket_name="deltalake"
        self.delta_path="data"
        self.file_path="file"

    def read_json(self, data_type, run_id, filename, int_pipeline_id, modality):
        file = f"{self.file_path}/{data_type}/{run_id}/{filename}"
        try:
            response = self.s3.get_object(
                Bucket=self.bucket_name,
                Key=file
            )
            try:
                json_data = response['Body'].read().decode('utf-8')
            finally:
                response['Body'].close()
            df = pd.read_json(io.StringIO(json_data))

            self.write_delta(df, data_type, run_id, int_pipeline_id, modality)

        except ClientError as e:
            print(f"Error reading {file}: {e}")

    def write_delta(self, df, data_type, run_id, int_pipeline_id, modality):

        delta_table_path=f"s3://{self.bucket_name}/{self.delta_path}/{data_type}/{run_id}"

        for col in df.select_dtypes(include=['object']).columns:
            df[col] = df[col].astype(str)

        dot_metadata = self.read_template(modality)

        template_col = dot_metadata[0]
        template_id = dot_metadata[1]

        df['internal_pipeline_id'] = str(int_pipeline_id)
        df['template_id'] = str(template_id)
        df['modality'] = modality
        for col in template_col:
            df[col] = None

        # Standardize column names - ensure dot_ prefixed columns exist
        if 'assignee' in df.columns and 'dot_assignee' not in df.columns:
            user_service = UserService(self.session)
            def username_to_id(username):
                user = user_service.get_user_by_username(username)
                return str(user.id) if user else None
            df['dot_assignee'] = df['assignee'].apply(username_to_id)
            df.loc[df['dot_assignee'].notna(), 'dot_status'] = 'not_started'
        
        # Ensure dot_status exists from status column if needed
        if 'status' in df.columns and 'dot_status' not in df.columns:
            df['dot_status'] = df['status']

        # Handle annotator assignments if dot_assignee exists
        if 'dot_assignee' in df.columns:
            annotator_assignments = {}
            # Count assigned questions per user_id
            user_ids = df['dot_assignee'].dropna()
            for user_id in user_ids.unique():
                if user_id:
                    annotator_assignments[uuid.UUID(user_id)] = (user_ids == user_id).sum()
            # Save annotators to pipeline_run_annotator table
            if annotator_assignments:
                from src.annotator.annotator_service import save_pipeline_annotator
                save_pipeline_annotator(
                    db=self.session,
                    annotator_assignments=annotator_assignments,
                    pipeline_run_id=int_pipeline_id,
                    assigned_at=datetime.now(ZoneInfo("Asia/Kuala_Lumpur"))
                )

        df['created_at'] = datetime.now(ZoneInfo("Asia/Kuala_Lumpur"))
        df['updated_at'] = datetime.now(ZoneInfo("Asia/Kuala_Lumpur"))
        df['created_by'] = str(self.current_user.id)
        df['updated_by'] = str(self.current_user.id)
        df['reviewer'] = 'None'
        df = self.add_uuid(df)
        df = df.astype(str)

        write_deltalake(
            table_or_uri=delta_table_path,
            data=df,
            mode="append",
            storage_options=self.minio_delta_config
        )

    @newrelic.agent.function_trace()
    def read_delta(self, run_id, page, page_size, filterData):
        newrelic.agent.add_custom_attribute('run_id', run_id)
        newrelic.agent.add_custom_attribute('page_size', page_size)
        
        # Monitor memory usage at start
        process = psutil.Process(os.getpid())
        start_memory = process.memory_info().rss / 1024 / 1024  # MB
        newrelic.agent.add_custom_attribute('memory_start_mb', start_memory)
        
        delta_table_path=f"s3://{self.bucket_name}/{self.delta_path}/sft/{run_id}"

        # Load Delta table - DeltaTable constructor automatically loads the latest version
        table=DeltaTable(
            delta_table_path,
            storage_options=self.minio_delta_config
        )
        
        # Get table metadata and ensure we're reading the latest version
        try:
            table_files = table.files()
            num_files = len(table_files)
            current_version = table.version()
            newrelic.agent.add_custom_attribute('delta_table_files', num_files)
            newrelic.agent.add_custom_attribute('delta_table_version', current_version)
            print(f"Reading Delta table version {current_version} with {num_files} files")
        except:
            pass
        
        # Memory-efficient reading: Use PyArrow but ensure we get the latest version
        try:
            # Force table metadata refresh to ensure latest version
            latest_version = table.version()
            newrelic.agent.add_custom_attribute('delta_table_latest_version', latest_version)
            
            # Use PyArrow for memory efficiency with explicit latest version
            # Only select columns we actually need to reduce memory usage
            arrow_table = table.to_pyarrow_table(
                # We could add column filtering here if needed:
                # columns=['internal_uuid', 'question', 'answer', 'dot_status', 'dot_assignee', ...]
            )
            
            # Monitor memory after loading arrow table
            arrow_memory = process.memory_info().rss / 1024 / 1024  # MB
            newrelic.agent.add_custom_attribute('memory_after_arrow_mb', arrow_memory)
            newrelic.agent.add_custom_attribute('arrow_table_size_mb', arrow_table.nbytes / 1024 / 1024)
            
            # Convert to pandas with memory optimization - only convert what we need
            df = arrow_table.to_pandas(
                strings_to_categorical=False,  # We'll handle categoricals selectively
                zero_copy_only=False,
                date_as_object=False
            )
            
            # Clean up arrow table from memory immediately
            del arrow_table
            
        except Exception as e:
            # Fallback to direct pandas if PyArrow fails
            newrelic.agent.add_custom_attribute('pyarrow_fallback_reason', str(e))
            print(f"PyArrow failed, falling back to to_pandas(): {e}")
            df = table.to_pandas()
        
        # Monitor memory after pandas conversion
        pandas_memory = process.memory_info().rss / 1024 / 1024  # MB
        newrelic.agent.add_custom_attribute('memory_after_pandas_mb', pandas_memory)
        
        # Convert string columns to categorical to save memory
        for col in df.select_dtypes(include=['object']).columns:
            try:
                if df[col].nunique() / len(df) < 0.5:  # If less than 50% unique values
                    df[col] = df[col].astype('category')
            except:
                pass  # Skip if conversion fails
        
        # Optimize sorting and deduplication
        # First filter out null internal_uuid to reduce data size
        df = df[df['internal_uuid'].notna()]
        
        # Sort and deduplicate in one operation using groupby
        # This is more memory efficient than sort + drop_duplicates
        df = df.sort_values(by=['internal_uuid', 'updated_at'], ascending=[True, False])
        df = df.drop_duplicates(subset=['internal_uuid'], keep='first')

        if filterData:
            search = filterData.search
            status = filterData.status
            assignee = filterData.assignee
            
            # Ensure dot_ columns exist for consistent filtering
            if 'dot_status' not in df.columns and 'status' in df.columns:
                df['dot_status'] = df['status']
            if 'dot_assignee' not in df.columns and 'assignee' in df.columns:
                df['dot_assignee'] = df['assignee']
            
            # Apply filters - empty results are valid, not errors
            if search:
                # Use boolean mask instead of creating new dataframe
                mask = (df['question'].str.contains(search, case=False, na=False) | 
                       df['answer'].str.contains(search, case=False, na=False) | 
                       df['internal_uuid'].str.contains(search, na=False))
                df = df[mask]
            
            if status and 'dot_status' in df.columns:
                # Handle special case for "unassigned" status
                if "unassigned" in status:
                    # Create mask for unassigned: None, 'None', or 'unassigned'
                    unassigned_mask = (
                        df['dot_status'].isna() | 
                        (df['dot_status'] == 'None') | 
                        (df['dot_status'] == 'unassigned')
                    )
                    # Get other statuses (non-unassigned)
                    other_statuses = [s for s in status if s != "unassigned"]
                    if other_statuses:
                        # Combine unassigned mask with other status filters
                        other_mask = df['dot_status'].isin(other_statuses)
                        mask = unassigned_mask | other_mask
                    else:
                        # Only unassigned filter
                        mask = unassigned_mask
                else:
                    # Normal status filtering
                    mask = df['dot_status'].isin(status)
                df = df[mask]
            
            if assignee and 'dot_assignee' in df.columns:
                mask = df['dot_assignee'].isin(assignee)
                df = df[mask]

        # Handle empty dataframe after filtering
        if df.empty:
            from src.dataset.dataset_schema import BatchData
            return BatchData(
                page=page,
                page_size=page_size,
                total_rows=0,
                total_pages=0,
                data=[]
            )
        
        template_id = self.getLatestTemplate(run_id)
        if template_id is None:
            return "No template found for the given run_id"
        template_id = UUID(template_id)
        modality = df['modality'].unique()[0]

        get_col = self.read_template(modality, template_id)

        template_col = get_col[0]
        original_column = df.columns.tolist()
        filter_col = [item for item in original_column if not item.startswith('dot_')]
        combine_col = filter_col + template_col

        # Only select columns that exist, avoiding unnecessary column creation
        existing_cols = [col for col in combine_col if col in df.columns]
        missing_cols = [col for col in combine_col if col not in df.columns]
        
        # Select existing columns first
        df = df[existing_cols]
        
        # Add missing columns only if needed
        if missing_cols:
            for col in missing_cols:
                df[col] = pd.NA
            # Reorder to match combine_col
            df = df[combine_col]

        # Rename columns in-place to avoid copy
        df.columns = [col.replace("dot_", "", 1) for col in df.columns]

        if 'internal_uuid' in df.columns and 'uuid' not in df.columns:
            df['uuid'] = df['internal_uuid']

        if modality == 'text':
            schema = BatchDatumText.model_fields.items()
        if modality == 'visual':
            schema = BatchDatumVisual.model_fields.items()
        if modality == 'audio':
            schema = BatchDatumAudio.model_fields.items()

        for field_name, field in schema:
            if field.annotation is str and field_name in df.columns:
                if df[field_name].dtype.name == 'category':
                    # Add empty string to categories if not already present
                    if '' not in df[field_name].cat.categories:
                        df[field_name] = df[field_name].cat.add_categories([''])
                    df[field_name] = df[field_name].fillna('')
                else:
                    df[field_name] = df[field_name].fillna('')

        # Calculate pagination before slicing to avoid holding full df
        total_rows = len(df)
        start = (page - 1) * page_size
        end = start + page_size

        # Only slice the data we need for this page
        page_df = df.iloc[start:end].copy()  # Explicit copy for clean memory
        
        # Convert only the page data to dict
        data = page_df.to_dict(orient="records")
        
        # Allow garbage collection of the full dataframe
        del df
        del page_df
        
        # Monitor final memory usage
        end_memory = process.memory_info().rss / 1024 / 1024  # MB
        memory_delta = end_memory - start_memory
        newrelic.agent.add_custom_attribute('memory_end_mb', end_memory)
        newrelic.agent.add_custom_attribute('memory_delta_mb', memory_delta)
        newrelic.agent.add_custom_attribute('total_rows_processed', total_rows)

        return {
            "page": page,
            "page_size": page_size,
            "total_rows": total_rows,
            "total_pages": (total_rows + page_size - 1) // page_size,
            "template_id": template_id,
            "data": data
        }
    
    def add_uuid(self, df: pd.DataFrame, uuid_col:str="internal_uuid")->pd.DataFrame:

        df[uuid_col] = [str(uuid.uuid4()) for _ in range(len(df))]
        return df
        
    def write_mysql(self, pipeline_run_id, pipeline_run_name, pipeline_modality, int_pipeline_id) -> PipelineRun:
        try:
            # Find the default annotation template for the given modality
            template = self.session.query(AnnotationTemplate).filter(
                AnnotationTemplate.is_default == True,
                AnnotationTemplate.modality == pipeline_modality
            ).first()
            template_id = template.id if template else None

            # Create a test record
            record = PipelineRun(
                id = int_pipeline_id,
                run_id=pipeline_run_id,
                run_name=pipeline_run_name,
                modality=pipeline_modality,
                template_id=template_id,
                download_link="https://example.com/test-batch-001.zip",
                created_by=self.current_user.id,
                created_at=datetime.now(ZoneInfo("Asia/Kuala_Lumpur")),
                updated_by=self.current_user.id,
                updated_at=datetime.now(ZoneInfo("Asia/Kuala_Lumpur"))
            )
            # Add to session and commit
            self.session.add(record)
            self.session.commit()
            self.session.refresh(record)
            return {"message": "Test data created successfully", "record": record}
        except Exception as e:
            self.session.rollback()
            print(f"Error creating test data: {str(e)}")
            raise HTTPException(
                status_code=500,
                detail=f"Error creating test data: {str(e)}"
            )
    
    def getLatestDelta(self, run_id, include_dot_col=False):
        delta_table_path=f"s3://{self.bucket_name}/{self.delta_path}/sft/{run_id}"

        table=DeltaTable(
            delta_table_path,
            storage_options=self.minio_delta_config
        )

        df = table.to_pandas()

        df = df.sort_values(by=['internal_uuid', 'updated_at'], ascending=[True, False])
        df = df.drop_duplicates(subset=['internal_uuid'], keep='first')

        original_column = df.columns.tolist()
        if include_dot_col == False:
            filter_col = [item for item in original_column if not item.startswith('dot_')]
            df = df[filter_col]

        return df

    @newrelic.agent.function_trace()
    def update(self, pipeline_run_id, internal_uuid, updateData):
        
        delta_table_path = f"s3://{self.bucket_name}/{self.delta_path}/sft/{pipeline_run_id}"
        df = self.getLatestDelta(pipeline_run_id)
        df = df[df['internal_uuid'] == internal_uuid]
        result = {'dot_' + item.id: '' if item.defaultValue is None or item.defaultValue == "None" else item.defaultValue for item in updateData}
        df_result = pd.DataFrame([result])
        combine = pd.concat([df.reset_index(drop=True), df_result.reset_index(drop=True)], axis=1)

        df = combine
        df['updated_at'] = datetime.now(ZoneInfo("Asia/Kuala_Lumpur"))
        df['updated_by'] = str(self.current_user.id)
        # Explicitly ensure updated_by is string (in case it wasn’t object dtype)
        df['updated_by'] = df['updated_by'].fillna('').astype(str)
        latest_template = self.getLatestTemplate(pipeline_run_id)
        df['template_id'] = latest_template

        # Only fill NaNs in object (string) columns to avoid type issues
        for col in df.select_dtypes(include='object').columns:
            df[col] = df[col].fillna('')
  
        # Drop index column if present
        if '__index_level_0__' in df.columns:
            df = df.drop(columns=['__index_level_0__'])

        write_deltalake(
            table_or_uri=delta_table_path,
            data=df,
            mode="append",
            schema_mode="merge",
            storage_options=self.minio_delta_config
        )
        return df

    @newrelic.agent.function_trace()
    def batch_update(self, pipeline_run_id, update_items):
        """
        Efficiently update multiple records in a single operation.
        
        Args:
            pipeline_run_id: The pipeline run ID
            update_items: List of dicts with 'internal_uuid' and 'updateData' keys
        """
        delta_table_path = f"s3://{self.bucket_name}/{self.delta_path}/sft/{pipeline_run_id}"
        
        # Load the delta table once
        df = self.getLatestDelta(pipeline_run_id)
        
        # Filter to only the records we need to update
        uuids_to_update = [item['internal_uuid'] for item in update_items]
        df_filtered = df[df['internal_uuid'].isin(uuids_to_update)]
        
        if df_filtered.empty:
            return df_filtered
        
        # Create a mapping of uuid to update data for efficient lookup
        update_map = {item['internal_uuid']: item['updateData'] for item in update_items}
        
        # Prepare batch update data
        batch_updates = []
        for _, row in df_filtered.iterrows():
            internal_uuid = row['internal_uuid']
            if internal_uuid in update_map:
                updateData = update_map[internal_uuid]
                result = {'dot_' + item.id: '' if item.defaultValue is None or item.defaultValue == "None" else item.defaultValue for item in updateData}
                
                # Create updated row by combining original data with updates
                updated_row = row.to_dict()
                updated_row.update(result)
                updated_row['updated_at'] = datetime.now(ZoneInfo("Asia/Kuala_Lumpur"))
                updated_row['updated_by'] = str(self.current_user.id)
                
                batch_updates.append(updated_row)
        
        if not batch_updates:
            return pd.DataFrame()
        
        # Create DataFrame from all updates
        df_batch = pd.DataFrame(batch_updates)
        
        # Set template_id and ensure data consistency
        latest_template = self.getLatestTemplate(pipeline_run_id)
        df_batch['template_id'] = latest_template
        
        # Only fill NaNs in object (string) columns to avoid type issues
        for col in df_batch.select_dtypes(include='object').columns:
            df_batch[col] = df_batch[col].fillna('')
        
        # Drop index column if present
        if '__index_level_0__' in df_batch.columns:
            df_batch = df_batch.drop(columns=['__index_level_0__'])
        
        # Write all updates in a single operation
        write_deltalake(
            table_or_uri=delta_table_path,
            data=df_batch,
            mode="append",
            schema_mode="merge",
            storage_options=self.minio_delta_config
        )
        
        return df_batch

    @newrelic.agent.function_trace()
    def getStat(self, pipeline_run_id: str, filterData: dict = None):

        delta_table_path=f"s3://{self.bucket_name}/{self.delta_path}/sft/{pipeline_run_id}"

        table=DeltaTable(
            delta_table_path,
            storage_options=self.minio_delta_config
        )

        df = table.to_pandas()
        
        if filterData:
            # Assignee filter (list)
            if getattr(filterData, "assignee", None):
                df = df[df['dot_assignee'].isin(filterData.assignee)]

        df = df.sort_values(by=['internal_uuid', 'updated_at'], ascending=[True, False])
        df = df.drop_duplicates(subset=['internal_uuid'], keep='first')
        # df = df[df['dot_assignee'] == user_uuid]

        total = df['internal_uuid'].nunique()
        in_progress = df[df['dot_status'] == 'in_progress']['internal_uuid'].nunique()
        annotation_complete = df[df['dot_status'] == 'annotation_complete']['internal_uuid'].nunique()
        ready_for_qa = df[df['dot_status'] == 'ready_for_qa']['internal_uuid'].nunique()
        qa_approve = df[df['dot_status'] == 'qa_approve']['internal_uuid'].nunique()
        rework = df[df['dot_status'] == 'rework']['internal_uuid'].nunique()
        unassigned = df[df['dot_assignee'] == 'None']['internal_uuid'].nunique()
        not_started = df[df['dot_status'] == 'not_started']['internal_uuid'].nunique()

        status = { 
                    "total": total,
                    "in_progress": in_progress,
                    "annotation_complete": annotation_complete,
                    "ready_for_qa": ready_for_qa,
                    "qa_approve": qa_approve,
                    "rework": rework,
                    "unassigned": unassigned,
                    "not_started": not_started
                }

        return status
    
    def read_template(self, modality, template_id: str = 'default' ) -> List[AnnotationTemplate]:
        if template_id == 'default':
            # Get all matching templates, but use only the first one if multiple
            templates = self.session.query(AnnotationTemplate).filter(
                AnnotationTemplate.is_default == True,
                AnnotationTemplate.modality == modality
            ).all()
            if not templates:
                return [], None
            template = templates[0]
            field_col = template.fields
            columns_col = [item["id"] for item in field_col]
            template_col = ["dot_" + item for item in columns_col]
            return template_col, template.id
        else:
            query_col = self.session.query(AnnotationTemplate.fields).where(AnnotationTemplate.id == template_id).where(AnnotationTemplate.modality == modality).all()
            field_col =  [row[0] for row in query_col]
            columns_col = [item["id"] for group in field_col for item in group]
            template_col = ["dot_" + item for item in columns_col]
            return template_col, template_id
    
    def updateTemplate(self, pipeline_run_uuid, template_uuid):

        delta_table_path = f"s3://{self.bucket_name}/{self.delta_path}/sft/{pipeline_run_uuid}"

        data = {'template_id': template_uuid}
        df = pd.DataFrame([data])
        df['updated_at'] = datetime.now(ZoneInfo("Asia/Kuala_Lumpur"))

        write_deltalake(
            table_or_uri=delta_table_path,
            data=df,
            mode="append",
            schema_mode="merge",
            storage_options=self.minio_delta_config
        )

    def getLatestTemplate(self, pipeline_run_uuid):

        delta_table_path = f"s3://{self.bucket_name}/{self.delta_path}/sft/{pipeline_run_uuid}"
        table=DeltaTable(
            delta_table_path,
            storage_options=self.minio_delta_config
        )

        df = table.to_pandas()
        df = df[['template_id', 'updated_at']]
        # Filter out None and empty template_ids
        df = df[df['template_id'].notna() & (df['template_id'] != '')]
        
        if df.empty:
            # Fallback: get any template_id from the full dataset
            full_df = table.to_pandas()
            template_ids = full_df['template_id'].dropna()
            template_ids = template_ids[template_ids != '']
            if not template_ids.empty:
                return str(template_ids.iloc[0])
            else:
                # Last resort: return a default template or raise more informative error
                raise HTTPException(
                    status_code=500, 
                    detail=f"No valid template_id found for pipeline_run_uuid: {pipeline_run_uuid}"
                )
        
        df = df.sort_values(by=['updated_at'], ascending=[False])
        df = df.drop_duplicates(subset=['template_id'], keep='first')
        
        if df.empty:
            return None
            
        latest_template = df['template_id'].iloc[0]

        return latest_template

    def getQuestion(self, question_id, pipeline_run_id):
        
        delta_table_path=f"s3://{self.bucket_name}/{self.delta_path}/sft/{pipeline_run_id}"

        table=DeltaTable(
            delta_table_path,
            storage_options=self.minio_delta_config
        )
        df = table.to_pandas()

        template_id = self.getLatestTemplate(pipeline_run_id)
        df = df.sort_values(by=['internal_uuid', 'updated_at'], ascending=[True, False])
        df = df.drop_duplicates(subset=['internal_uuid'], keep='first')
        df = df[df['internal_uuid'].notna()]
        df = df[df['internal_uuid'].str.contains(question_id, case=False, na=False)]

        template_id = UUID(template_id)
        modality = df['modality'].unique()[0]
        get_col = self.read_template(modality, template_id)

        template_col = get_col[0]
        original_column = df.columns.tolist()
        filter_col = [item for item in original_column if not item.startswith('dot_')]
        combine_col = filter_col + template_col

        for col in combine_col:
            if col not in df.columns:
                df[col] = pd.NA  # or use np.nan
        df = df[combine_col]

        df.columns = [col.replace("dot_", "", 1) for col in df.columns]

        page_df = df.iloc[0:1]
        data = page_df.to_dict(orient="records")

        return {
            "data": data,
            "template_id": template_id
        }

    def assign(self, run_id: str, annotators: list):

        delta_table_path=f"s3://{self.bucket_name}/{self.delta_path}/sft/{run_id}"

        table=DeltaTable(
            delta_table_path,
            storage_options=self.minio_delta_config
        )
        df = table.to_pandas()
        df = df.sort_values(by=['internal_uuid', 'updated_at'], ascending=[True, False])
        df = df.drop_duplicates(subset=['internal_uuid'], keep='first')
        for user, count in annotators.items():
            free_pair = df[df['dot_assignee'].isin(['None',''])].shape[0]
            df = df[df['dot_assignee'].isin (['None',''])]
            if (free_pair - count) >= 0 and count > 0:
                df_rand = df.sample(n=count)
                internal_uuid = df_rand['internal_uuid'].values.tolist()
                df.loc[df['internal_uuid'].isin(internal_uuid), 'dot_assignee'] = user
                df.loc[df['internal_uuid'].isin(internal_uuid), 'dot_status'] = 'not_started'
                df['updated_at'] = datetime.now(ZoneInfo("Asia/Kuala_Lumpur"))
                if '__index_level_0__' in df.columns:
                    df = df.drop(columns=['__index_level_0__'])
                df = df.fillna('None')
                df_user = df[df['dot_assignee']==user]
                write_deltalake(
                    table_or_uri=delta_table_path,
                    data=df_user,
                    mode="append",
                    schema_mode="merge",
                    storage_options=self.minio_delta_config
                )
                free_pair = (free_pair - count)
            else:
                print(f'unable to allocate {count} QA pair to {user}. available QA pair: {free_pair}')

        mcg = 'distribute question to users accordingly ...'
        return mcg
    
    def randomQa(self, run_id, qa):

        delta_table_path=f"s3://{self.bucket_name}/{self.delta_path}/sft/{run_id}"

        table=DeltaTable(
            delta_table_path,
            storage_options=self.minio_delta_config
        )
        df = table.to_pandas()
        df = df.sort_values(by=['internal_uuid', 'updated_at'], ascending=[True, False])
        df = df.drop_duplicates(subset=['internal_uuid'], keep='first')
        df = df[df['internal_uuid'].notna()]

        qa_ready = df[df['dot_status'] == 'annotation_complete'].shape[0]
        if df[df['dot_status'] == 'annotation_complete'].shape[0] == 0:
            mcg = 'no QA pair ready for review'
            return mcg
        else:
            qa_ready = df[df['dot_status'] == 'annotation_complete'].shape[0]
            df = df[df['dot_status'] == 'annotation_complete']
            df = df.sort_values(by=['internal_uuid', 'updated_at'], ascending=[True, False])
            df = df.drop_duplicates(subset=['internal_uuid'], keep='first')

            for user, count in qa.items():
                if (qa_ready - count) >= 0:
                    df_rand = df.sample(n=count)
                    internal_uuid = df_rand['internal_uuid'].values.tolist()
                    df.loc[df['internal_uuid'].isin(internal_uuid), 'reviewer'] = user
                    df.loc[df['internal_uuid'].isin(internal_uuid), 'dot_status'] = 'ready_for_qa'
                    df['updated_at'] = datetime.now(ZoneInfo("Asia/Kuala_Lumpur"))
                    if '__index_level_0__' in df.columns:
                        df = df.drop(columns=['__index_level_0__'])
                    df = df.fillna('None')
                    write_deltalake(
                        table_or_uri=delta_table_path,
                        data=df,
                        mode="append",
                        schema_mode="merge",
                        storage_options=self.minio_delta_config
                    )
                    qa_ready = (qa_ready - count)
                else:
                    print(f'unable to allocate {count} QA pair to {user}. available QA pair: {qa_ready}')
    
    def auditId(self, run_id, internal_uuid):
        
        delta_table_path=f"s3://{self.bucket_name}/{self.delta_path}/sft/{run_id}"

        table=DeltaTable(
            delta_table_path,
            storage_options=self.minio_delta_config
        )
        df = table.to_pandas()
        
        df = df[df['internal_uuid'] == internal_uuid]
        df = df.sort_values(by=['updated_at'], ascending=[False])
        df.columns = df.columns.str.replace('^dot_', '', regex=True)
        if '__index_level_0__' in df.columns:
                    df = df.drop(columns=['__index_level_0__'])
        df = df.fillna('None')
        data = df.to_dict(orient="records")

        return data

    def upload_zip(self, contents: bytes, file, data_type, run_id, run_name, modality):
        try:
        # Ensure the bucket exists
            self.s3.head_bucket(Bucket=self.bucket_name)
        except ClientError:
        # If not, create the bucket
            self.s3.create_bucket(Bucket=self.bucket_name)

        try:
        # # Upload to MinIO
            file_key = f"upload/{data_type}/{run_id}/{file.filename}"

            self.s3.put_object(
                Bucket=self.bucket_name,
                Key=file_key,
                Body=contents,
                ContentType=file.content_type
            )

            zip_stream = BytesIO(contents)

            with tempfile.TemporaryDirectory() as tmpdir:
                tmp_path = Path(tmpdir)

            # Extract zip to temp dir
            with zipfile.ZipFile(zip_stream) as zip_file:
                zip_file.extractall(tmp_path)

            uploaded = []

            # Get all items in the extracted directory (for debugging if needed)
            # extracted_items = list(tmp_path.iterdir())
            
            # Upload all files recursively, preserving structure
            for file_path in tmp_path.rglob("*"):
                if file_path.is_file():
                    try:
                        # Calculate relative path from the temp directory
                        rel_path = file_path.relative_to(tmp_path)
                        s3_key = f"{self.file_path}/{data_type}/{run_id}/{rel_path}"

                        self.s3.upload_file(
                            Filename=str(file_path),
                            Bucket=self.bucket_name,
                            Key=str(s3_key)
                        )
                        uploaded.append(str(s3_key))
                    except Exception as e:
                        print(f"Error uploading file {file_path}: {e}")
                        raise

            prefix = f"{self.file_path}/{data_type}/{run_id}/"

            response = self.s3.list_objects_v2(Bucket=self.bucket_name, Prefix=prefix)

            json_files = []
            if "Contents" in response:
                for obj in response["Contents"]:
                    key = obj["Key"]
                    if key.endswith(".json"):
                        json_files.append(key)

            if not json_files:
                raise HTTPException(status_code=400, detail="No JSON files found in uploaded zip")

            now = datetime.now().strftime("%Y%m%d%H%M%S")
            filename = f"{now}.json"

            original_key = json_files[0]
            new_key = f"{prefix}{filename}"

            self.s3.copy_object(
                Bucket=self.bucket_name,
                CopySource={'Bucket': self.bucket_name, 'Key': original_key},
                Key=new_key
            )

            self.s3.delete_object(Bucket=self.bucket_name, Key=original_key)

            internal_pipeline_id = uuid.uuid4()

            self.write_mysql(run_id, run_name, modality, internal_pipeline_id)
            self.read_json(data_type, run_id, filename, internal_pipeline_id, modality)

        except (BotoCoreError, ClientError) as e:
            raise HTTPException(status_code=500, detail=str(e))

    def delete_batch_data(self, run_id):
        """Delete all S3/MinIO objects for a batch's run_id under both sft/ paths ('data' and 'file')."""
        prefixes = [
            f"data/sft/{run_id}/",
            f"file/sft/{run_id}/",
            f"upload/sft/{run_id}/"
        ]
        s3 = self.s3
        bucket = self.bucket_name
        for prefix in prefixes:
            try:
                response = s3.list_objects_v2(Bucket=bucket, Prefix=prefix)
                if "Contents" in response:
                    for obj in response["Contents"]:
                        key = obj["Key"]
                        s3.delete_object(Bucket=bucket, Key=key)
            except Exception as e:
                print(f"Error deleting S3 objects for run_id {run_id} with prefix {prefix}: {e}")

    def getAnnotatorStats(self, pipeline_run_id: str):
        """
        Returns a list of annotators with their per-status counts and completion rate for the given batch.
        Output: [
            {
                'id': <user_id>,
                'name': <user_name>,
                'not_started': <int>,
                'in_progress': <int>,
                'annotation_complete': <int>,
                'ready_for_qa': <int>,
                'qa_approve': <int>,
                'rework': <int>,
                'unassigned': <int>,
                'total': <int>,
                'completion_rate': <float>
            }, ...
        ]
        """
        delta_table_path = f"s3://{self.bucket_name}/{self.delta_path}/sft/{pipeline_run_id}"
        table = DeltaTable(
            delta_table_path,
            storage_options=self.minio_delta_config
        )
        df = table.to_pandas()
        # Only keep latest per question
        df = df.sort_values(by=['internal_uuid', 'updated_at'], ascending=[True, False])
        df = df.drop_duplicates(subset=['internal_uuid'], keep='first')
        # Only keep rows with an assignee
        df = df[df['dot_assignee'].notna() & (df['dot_assignee'] != '') & (df['dot_assignee'] != 'None')]
        if df.empty:
            return []
        # Group by assignee and status
        group = df.groupby(['dot_assignee', 'dot_status'])['internal_uuid'].nunique().unstack(fill_value=0)
        # All possible statuses
        statuses = ['not_started', 'in_progress', 'annotation_complete', 'ready_for_qa', 'qa_approve', 'rework', 'unassigned']
        # Prepare user info lookup
        user_service = UserService(self.session)
        results = []
        for assignee_id, row in group.iterrows():
            # Ensure assignee_id is a UUID for lookup
            user = None
            try:
                assignee_uuid = assignee_id if isinstance(assignee_id, uuid.UUID) else uuid.UUID(str(assignee_id))
                user = user_service.get_user(assignee_uuid)
            except Exception:
                user = None
            name = user.name if user else str(assignee_id)
            stat_counts = {status: int(row.get(status, 0)) for status in statuses}
            total = sum(stat_counts.values())
            completed = stat_counts['annotation_complete']
            completion_rate = (completed / total) * 100 if total > 0 else 0.0
            results.append({
                'id': str(assignee_id),
                'name': name,
                **stat_counts,
                'total': total,
                'completion_rate': round(completion_rate, 2)
            })
        return results
    
    def overwrite_delta(self, run_id):
        print ("Overwriting Delta table with compaction data...")

        delta_table_path=f"s3://{self.bucket_name}/{self.delta_path}/sft/{run_id}"

        table=DeltaTable(
            delta_table_path,
            storage_options=self.minio_delta_config
        )
        df = table.to_pandas()
        write_deltalake(
            table_or_uri=delta_table_path,
            ata=df,
            mode="overwrite",
            schema_mode="merge",
            storage_options=self.minio_delta_config
        )