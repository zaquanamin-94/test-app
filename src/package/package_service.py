# This is the package_service module for the package
from src.package.package_model import Package
from src.package.package_schema import PackageCreateSchema
from sqlmodel import Session, select
from datetime import datetime
import uuid
from src.utils.datetime import get_gmt8_now
from src.data_v2.data_v2_model import PipelineRun
import io, zipfile
from src.utils.file import FileManager
from src.config import Config
from typing import List, Dict, Any
from sqlalchemy import func, desc
from src.user.user_model import User
from src.data_v2.data_v2_model import PipelineRunData
import pandas as pd


class PackageService:
    def __init__(self, session: Session, current_user: User):
        self.session = session
        self.current_user = current_user
        # package_fields_mapping = {
        #     'status': 'dot_status',
        #     'not_usable': 'dot_not_usable',
        #     'assignee': 'dot_assignee',
        #     'corrected_text': 'dot_corrected_question',
        #     'corrected_question': 'dot_corrected_question',
        #     'corrected_answer': 'dot_corrected_answer',
        #     'uuid': 'internal_uuid'
        # }

    def package_data(self, batch_id: uuid.UUID, package: PackageCreateSchema) -> Package:
        pipeline_run = self._get_pipeline_run(batch_id)
        df = self._load_and_filter_mysql(pipeline_run.id, package.package_all)
        df = self._flatten_and_filter_columns(df, package.fields)
        zip_bytes = self._dataframe_to_zipped_json(df)
        self._upload_package_zip(zip_bytes, pipeline_run, package.filename)
        new_package = Package(
            pipeline_uuid=batch_id,
            filename=package.filename,
            created_by=package.created_by,
            created_at=get_gmt8_now(),
            notes=package.notes
        )
        self.session.add(new_package)
        self.session.commit()
        self.session.refresh(new_package)
        return new_package

    # --- Helper functions ---
    def _get_pipeline_run(self, batch_id):
        pipeline_run = self.session.query(PipelineRun).filter(PipelineRun.id == batch_id).first()
        if not pipeline_run:
            raise ValueError(f"No pipeline_run found with id {batch_id}")
        return pipeline_run

    def _load_and_filter_mysql(self, pipeline_run_id: uuid.UUID, package_all: bool = False):
        # Query pipeline_run_data by pipeline_run_id
        query = select(PipelineRunData).where(PipelineRunData.pipeline_run_id == pipeline_run_id)
        results = self.session.execute(query).all()
        
        # Convert to list of dictionaries for DataFrame creation
        data_list = []
        for row in results:
            pipeline_data = row[0]  # Extract PipelineRunData from Row tuple
            
            # Start with flattened data_fields
            row_dict = {}
            if pipeline_data.data_fields and isinstance(pipeline_data.data_fields, dict):
                row_dict.update(pipeline_data.data_fields)
            
            # Add flattened template_fields
            if pipeline_data.template_fields and isinstance(pipeline_data.template_fields, dict):
                for key, value in pipeline_data.template_fields.items():
                    # Skip fields that conflict with database columns
                    if key not in ['status', 'assignee']:
                        row_dict[key] = value
            
            # Add database-specific fields
            row_dict.update({
                'id': str(pipeline_data.id),
                'pipeline_run_id': str(pipeline_data.pipeline_run_id),
                'assignee': str(pipeline_data.assignee) if pipeline_data.assignee else None,
                'status': pipeline_data.status,
                'created_at': pipeline_data.created_at,
                'updated_at': pipeline_data.updated_at,
                'updated_by': str(pipeline_data.updated_by),
                'created_by': str(pipeline_data.created_by)
            })
            
            data_list.append(row_dict)
        
        # Create DataFrame
        df = pd.DataFrame(data_list)
        
        # Apply filtering if not package_all
        if not package_all and not df.empty:
            # Filter for QA approved data only
            if 'status' in df.columns:
                df = df[df['status'] == 'qa_approve']
        
        return df

    def _flatten_and_filter_columns(self, df, fields):
        # Data is already flattened in _load_and_filter_mysql method
        # Now we just need to filter based on package.fields if provided
        if fields and not df.empty:
            # Cross check against the package.fields parameter to filter out keys
            available_fields = [f for f in fields if f in df.columns]
            df = df[available_fields]
        
        return df

    def _dataframe_to_zipped_json(self, df):
        json_bytes = df.to_json(orient="records", force_ascii=False).encode("utf-8")
        zip_buffer = io.BytesIO()
        with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
            zip_file.writestr("data.json", json_bytes)
        zip_buffer.seek(0)
        return zip_buffer.getvalue()

    def _upload_package_zip(self, zip_bytes, pipeline_run, filename):
        file_manager = FileManager(disk="packages", storage_type=Config.FILE_STORAGE_TYPE)
        run_id = pipeline_run.run_id if pipeline_run else str(pipeline_run.id)
        minio_key = f"sft/{run_id}/{filename}"
        if not minio_key.endswith(".zip"):
            minio_key += ".zip"

        if file_manager.storage_type == "local":
            folder_path = file_manager.base_dir / f"sft/{run_id}"
            folder_path.mkdir(parents=True, exist_ok=True)
            file_path = folder_path / (filename if filename.endswith('.zip') else filename + '.zip')
            with open(file_path, "wb") as f:
                f.write(zip_bytes)
        else:
            file_manager.minio_client.put_object(
                bucket_name=file_manager.disk,
                object_name=minio_key,
                data=io.BytesIO(zip_bytes),
                length=len(zip_bytes),
                content_type="application/zip"
            )

    def get_packages(self, batch_id: uuid.UUID):
        return self.session.query(Package).filter(Package.pipeline_uuid == batch_id).order_by(desc(Package.created_at)).all()

    def get_package_count(self):
        query = select(func.count(Package.id))
        return self.session.exec(query).first()

    def download_package(self, package_id: uuid.UUID):
        package = self.session.query(Package).filter(Package.id == package_id).first()
        if not package:
            return None, None, None
        pipeline_run = self.session.query(PipelineRun).filter(PipelineRun.id == package.pipeline_uuid).first()
        if not pipeline_run:
            return None, None, None
        run_id = pipeline_run.run_id
        filename = package.filename
        minio_key = f"sft/{run_id}/{filename}"
        return filename, run_id, minio_key

    def download_raw_zip(self, batch_id: uuid.UUID):
        pipeline_run = self.session.query(PipelineRun).filter(PipelineRun.id == batch_id).first()
        if not pipeline_run:
            return None, None
        run_id = pipeline_run.run_id
        run_name = pipeline_run.run_name
        folder_prefix = f"file/sft/{run_id}/"  # Note the trailing slash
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

    def get_all_packages_with_pipeline_info(self) -> List[Dict[str, Any]]:
        """
        Get all packages with pipeline run information for the packages page
        """
        # Left join Package with PipelineRun to include orphaned packages
        query = select(Package, PipelineRun).join(
            PipelineRun, Package.pipeline_uuid == PipelineRun.id, isouter=True
        ).order_by(Package.created_at.desc())
        
        results = self.session.exec(query).all()
        
        packages_with_info = []
        for package, pipeline_run in results:
            packages_with_info.append({
                "id": str(package.id),
                "filename": package.filename,
                "created_at": package.created_at.isoformat() if package.created_at else None,
                "notes": package.notes,
                "pipeline_run_name": pipeline_run.run_name if pipeline_run else "Unknown",
                "pipeline_run_id": pipeline_run.run_id if pipeline_run else "n/a",
                "created_by": package.created_by
            })
        
        return packages_with_info

    def delete_package(self, pipeline_uuid: uuid.UUID, filename: str ) -> dict:
        """
        Delete a package file from MinIO given its filename.
        Args:
            session (Session): The database self.session.
            filename (str): The filename of the package to delete.
        Returns:
            dict: Result of the deletion operation.
        """

        # Find the pipeline run to get run_id
        pipeline_run = self.session.query(PipelineRun).filter(PipelineRun.id == pipeline_uuid).first()
        if not pipeline_run:
            return {"error": "Pipeline run not found"}

        run_id = pipeline_run.run_id
        minio_key = f"sft/{run_id}/{filename}"
        if not minio_key.endswith(".zip"):
            minio_key += ".zip"

        file_manager = FileManager(disk="packages", storage_type=Config.FILE_STORAGE_TYPE)
        try:
            file_manager.delete(minio_key)
        except Exception as e:
            return {"error": f"Failed to delete file: {str(e)}"}

        return {"success": True}