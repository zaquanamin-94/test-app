from fastapi import APIRouter, Depends, File, UploadFile, HTTPException
from sqlmodel import Session
from src.utils.db import get_session
from src.utils.security import get_current_user
from src.deltalake.deltalake_service import DeltalakeService

v1_router = APIRouter(prefix="/deltalake", tags=["Deltalake"])

@v1_router.post("/upload")
async def upload_file(
        file: UploadFile = File(...), 
        data_type: str = 'sft', 
        run_id: str = 'run1', 
        run_name: str = 'run 1', 
        modality: str = 'text',
        session: Session = Depends(get_session),
        current_user = Depends(get_current_user)
    ):
    if not file.filename.endswith(".zip"):
        return {"error": "Only .zip files are supported"}
    
    try:
        contents = await file.read()
        service = DeltalakeService(session=session, current_user=current_user)
        service.upload_zip(
            contents=contents,
            file=file,
            data_type=data_type,
            run_id=run_id,
            run_name=run_name,
            modality=modality
        )
        return {"message": "File uploaded successfully", "run_id": run_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")