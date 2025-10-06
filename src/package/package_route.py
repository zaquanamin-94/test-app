# This is the package_route module for the package# This is the package_route module for the package
from fastapi import APIRouter, Depends, Body
from sqlmodel import Session
from src.utils.db import get_session
from src.utils.security import get_current_user
from src.package.package_service import PackageService
from src.package.package_schema import PackageCreateSchema
from src.package.package_model import Package
from src.data_v2.data_v2_model import PipelineRun
from src.utils.file import FileManager
from src.config import Config
import uuid
from fastapi.responses import RedirectResponse, StreamingResponse, FileResponse, Response
import io
import os

v1_router = APIRouter(prefix="/dataset/package", tags=["Package"])

@v1_router.get("")
def get_all(session: Session = Depends(get_session), current_user = Depends(get_current_user)):
    service = PackageService(session, current_user)
    return service.get_all_packages_with_pipeline_info()

@v1_router.get("/count")
def get_count(session: Session = Depends(get_session), current_user = Depends(get_current_user)):
    service = PackageService(session, current_user)
    return service.get_package_count()

# get all packages in a batch
@v1_router.get("/{batch_id}")
def get_batch_packages(batch_id: str, session: Session = Depends(get_session), current_user = Depends(get_current_user)):
    service = PackageService(session, current_user)
    pipeline_id = uuid.UUID(batch_id)
    return service.get_packages(pipeline_id)

@v1_router.post("/{batch_id}")
def create(
    batch_id: str,
    package: PackageCreateSchema = Body(...),
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    service = PackageService(session, current_user)
    pipeline_uuid = uuid.UUID(batch_id)
    new_package = service.package_data(pipeline_uuid, package)
    return new_package

@v1_router.get("/{package_id}/download")
def download_package(
    package_id: str,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    service = PackageService(session, current_user)
    result = service.download_package(uuid.UUID(package_id))
    if not result:
        return {"error": "Package not found"}
    filename, run_id, minio_key = result
    file_manager = FileManager(disk="packages", storage_type=Config.FILE_STORAGE_TYPE)
    if file_manager.storage_type == "local":
        abs_path = file_manager.base_dir / f"sft/{run_id}" / (filename if filename.endswith('.zip') else filename + '.zip')
        if not abs_path.exists():
            return {"error": "File not found"}
        return FileResponse(str(abs_path), media_type="application/zip", filename=os.path.basename(abs_path))
    else:
        try:
            obj = file_manager.minio_client.get_object(
                bucket_name=file_manager.disk,
                object_name=minio_key
            )
            stat = file_manager.minio_client.stat_object(
                file_manager.disk,
                minio_key
            )
            def file_stream():
                try:
                    for chunk in iter(lambda: obj.read(4096), b''):
                        yield chunk
                finally:
                    obj.close()
                    obj.release_conn()
            return StreamingResponse(
                file_stream(),
                media_type="application/zip",
                headers={
                    "Content-Disposition": f'attachment; filename="{filename if filename.endswith(".zip") else filename + ".zip"}"'
                }
            )
        except Exception as e:
            return {"error": f"File not found or error streaming: {str(e)}"}

@v1_router.get("/download-raw/{batch_id}")
def download_raw(
    batch_id: str,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    service = PackageService(session, current_user)
    pipeline_id = uuid.UUID(batch_id)
    zip_filename, zip_bytes = service.download_raw_zip(pipeline_id)
    if not zip_bytes:
        return {"error": "Batch folder not found or empty"}
    return StreamingResponse(
        io.BytesIO(zip_bytes),
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{zip_filename}"'}
    )

@v1_router.delete("/{id}")
def delete(id: str, session: Session = Depends(get_session), current_user = Depends(get_current_user)):
    service = PackageService(session, current_user)
    package = session.query(Package).filter(Package.id == uuid.UUID(id)).first()
    if not package:
        return {"error": "Package not found"}
    session.delete(package)
    service.delete_package(package.pipeline_uuid, package.filename)
    session.commit()
    return {"success": True}

