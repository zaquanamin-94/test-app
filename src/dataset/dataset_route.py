# This is the dataset_route module for the package
from fastapi import APIRouter, Depends, Body, HTTPException, Query, Response, status
from sqlmodel import Session
import newrelic.agent
from src.utils.db import get_session
from src.utils.security import get_current_user
from typing import List, Dict, Optional
from .dataset_model import (
    STATUS_OPTIONS,
    BatchNameUpdate
)
from .dataset_schema import BatchData, BulkAssigneeUpdatePayload
from src.deltalake.deltalake_service import DeltalakeService
from .dataset_service import (
    save_batch,
    get_all_batches,
    create_test_data,
    update_batch_name,
    update_batch_template,
    get_run_id_by_pipeline_uuid,
    update_pipeline_status,
    delete_batch
)
from src.deltalake.deltalake_model import updatePayload, filterPayload
from src.qa.qa_service import save_pipeline_qa
from src.qa.qa_schema import PipelineRunQACreateSchema
import uuid
from uuid import UUID
import json
import os
from src.utils.file import FileManager
from pydantic import ValidationError
from datetime import datetime
from zoneinfo import ZoneInfo

v1_router = APIRouter(prefix="/datasets", tags=["Dataset"])

# Get all the pipeline runs (all data sets)
@v1_router.get("")
@newrelic.agent.function_trace()
async def list_batches(
    session: Session = Depends(get_session),
    user_id: Optional[str] = Query(None),
    run_id: Optional[str] = Query(None)
) -> List[dict]:
    """List all dataset batches from pipeline_output table, optionally filtered by user_id and/or run_id"""
    parsed_user_id = None
    if user_id:
        try:
            parsed_user_id = uuid.UUID(user_id)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid user_id format")
    return get_all_batches(session, parsed_user_id, run_id)

# Get the dataset statistics
@v1_router.get("/{batch_id}/stats")
@newrelic.agent.function_trace()
def get_dataset_stats(
    batch_id: UUID,
    filters: Optional[str] = None,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    run_id = get_run_id_by_pipeline_uuid(session, batch_id)
    if filters:
        try:
            filters_dict = json.loads(filters)
            filters_obj = filterPayload(**filters_dict)
        except (json.JSONDecodeError, ValidationError) as e:
            raise HTTPException(status_code=400, detail=f"Invalid filters: {str(e)}")
    else:
        filters_obj = None

    service = DeltalakeService(session=session, current_user=current_user)
    return service.getStat(run_id, filters_obj)


@v1_router.get("/{batch_id}/preview-image")
def preview_image(
    batch_id: UUID,
    file: str,
    session: Session = Depends(get_session)):
    """
    Preview an image stored in MinIO or local storage under the deltalake bucket.
    Args:
        file (str): The relative file path (e.g., './images/T3/T3_Sejarah_SMK/page_64.png')
    Returns:
        The image as an HTTP response.
    """
    run_id = get_run_id_by_pipeline_uuid(session, batch_id)
    clean_file = file.lstrip("./")
    minio_path = f"file/sft/{run_id}/{clean_file}"
    fm = FileManager(disk="deltalake", storage_type="minio")
    try:
        content, media_type = fm.get_image_bytes(minio_path)
        return Response(content, media_type=media_type)
    except Exception as e:
        raise HTTPException(status_code=404, detail=f"Image not found or error: {str(e)}")



# Get batch data
@v1_router.get("/{batch_id}")
@newrelic.agent.function_trace()
async def get_batch(
    batch_id: UUID,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=1000),
    filters: Optional[str] = None,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
) -> BatchData:
    """Get all contents for a specific dataset, paginated""" 
    run_id = get_run_id_by_pipeline_uuid(session, batch_id)
    if filters:
        try:
            filters_dict = json.loads(filters)
            # Validate with Pydantic
            filters_obj = filterPayload(**filters_dict)
        except (json.JSONDecodeError, ValidationError) as e:
            raise HTTPException(status_code=400, detail=f"Invalid filters: {str(e)}")
    else:
        filters_obj = filterPayload() 
        
    service = DeltalakeService(session=session, current_user=current_user)
    return service.read_delta(run_id, page, page_size, filters_obj)

# update pipeline run name
@v1_router.put("/{batch_id}/name")
async def update_batch_name_endpoint(
    batch_id: UUID,
    update: BatchNameUpdate,
    session: Session = Depends(get_session)
) -> dict:
    """Update the name of a batch"""
    return update_batch_name(session, batch_id, update.run_name)

# template update for annotation
@v1_router.put("/{batch_id}/template")
async def update_batch_template_endpoint(
    batch_id: UUID,
    update: dict,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
) -> dict:
    return update_batch_template(session, current_user, batch_id, update.get("template_id"))

# @TODO move to annotator_route
@v1_router.put("/{batch_id}/bulk-assignee")
async def bulk_update_assignee(
    batch_id: UUID,
    payload: BulkAssigneeUpdatePayload = Body(...),
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    """[DEPRECATED - moved to /data/pipeline/{pipeline_run_id}/bulk-assign-annotators] Bulk update assignee for multiple questions in a batch"""
    return None

# Update QA with annotations
@v1_router.put("/{batch_id}/{question_id}")
@newrelic.agent.function_trace()
async def annotate_qa(
    batch_id: UUID,
    question_id: str,
    session: Session = Depends(get_session),
    updated_data: List[updatePayload] = Body(...),
    current_user = Depends(get_current_user)
) -> dict:
    """[DEPRECATED - moved to /data/annotate]"""
    return None

# assign Q&A pairs to QA for review
@v1_router.post("/{batch_id}/qa/assign")
def assign_qa_to_pipeline_run(
    qa: PipelineRunQACreateSchema = Body(...),
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    result = save_pipeline_qa(
        session,
        qa.qa_assignments,
        qa.pipeline_run_id,
        qa.assigned_at
    )

    run_id = get_run_id_by_pipeline_uuid(session, qa.pipeline_run_id)
    # Pass a dictionary as expected by Deltalake.assign
    service = DeltalakeService(session=session, current_user=current_user)
    service.randomQa(run_id, {str(k): v for k, v in qa.qa_assignments.items()})
    return result

# Start annotation endpoint
@v1_router.post("/{batch_id}/annotation/start", deprecated=True)
def start_pipeline_status_endpoint(
    batch_id: UUID,
    body: dict = Body(...),
    session: Session = Depends(get_session)
):
    """
    DEPRECATED: This endpoint has been replaced by PUT /data_v2/pipeline/{pipeline_run_id}/annotation/status
    Please update your code to use the new unified status endpoint.
    """
    status = body.get("status")
    if status is None:
        raise HTTPException(status_code=400, detail="Missing 'status' in request body")
    return update_pipeline_status(session, batch_id, status)

# Stop annotation endpoint
@v1_router.post("/{batch_id}/annotation/stop", deprecated=True)
def stop_pipeline_status_endpoint(
    batch_id: UUID,
    session: Session = Depends(get_session)
):
    """
    Stop annotation for a batch by setting status=0
    
    DEPRECATED: This endpoint has been replaced by PUT /data_v2/pipeline/{pipeline_run_id}/annotation/status
    Please update your code to use the new unified status endpoint.
    """
    return update_pipeline_status(session, batch_id, 0)

# Close annotation endpoint
@v1_router.post("/{batch_id}/annotation/close", deprecated=True)
def close_pipeline_status_endpoint(
    batch_id: UUID,
    body: dict = Body(...),
    session: Session = Depends(get_session)
):
    """
    Close annotation for a batch by setting status=2
    
    DEPRECATED: This endpoint has been replaced by PUT /data_v2/pipeline/{pipeline_run_id}/annotation/status
    Please update your code to use the new unified status endpoint.
    """
    status = body.get("status", 2)
    if status != 2:
        raise HTTPException(status_code=400, detail="Status must be 2 for closing annotation")
    return update_pipeline_status(session, batch_id, status)

# Get question edit history
@v1_router.get("/{batch_id}/question/{question_id}")
async def get_question_history(
    batch_id: UUID,
    question_id: str,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
) -> List[dict]:
    """retrieve question edit history"""
    run_id = get_run_id_by_pipeline_uuid(session, batch_id)
    service = DeltalakeService(session=session, current_user=current_user)
    return service.auditId(run_id, question_id)

@v1_router.delete("/{batch_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_batch_endpoint(
    batch_id: UUID,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    success = delete_batch(session, current_user, batch_id)
    if not success:
        raise HTTPException(status_code=404, detail=f"Batch {batch_id} not found or could not be deleted")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
