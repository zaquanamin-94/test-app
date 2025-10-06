# This is the annotator_route module for the package# This is the annotator_route module for the package
from fastapi import APIRouter, Depends, Body, Query
from sqlmodel import Session
from src.utils.db import get_session
from src.utils.security import get_current_user
from .annotator_service import save_pipeline_annotator, get_pipeline_annotators
from .annotator_schema import PipelineRunAnnotatorCreateSchema
from src.deltalake.deltalake_service import DeltalakeService
from src.dataset.dataset_service import (
    get_run_id_by_pipeline_uuid
)
from uuid import UUID
from datetime import datetime
from zoneinfo import ZoneInfo


v1_router = APIRouter(prefix="/dataset/annotators", tags=["Annotator"])

@v1_router.get("")
def get_all(session: Session = Depends(get_session)):
    return None

# save the assigned annotators to a dataset
@v1_router.post("")
def assign_annotator_to_pipeline_run(
    annotator: PipelineRunAnnotatorCreateSchema = Body(...),
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    result = save_pipeline_annotator(
        db=session,
        annotator_assignments=annotator.annotator_assignments,
        pipeline_run_id=annotator.pipeline_run_id,
        assigned_at=annotator.assigned_at
    )
    run_id = get_run_id_by_pipeline_uuid(session, annotator.pipeline_run_id)
    # Pass a dictionary as expected by DeltalakeService.assign
    service = DeltalakeService(session=session, current_user=current_user)
    service.assign(run_id, annotator.annotator_assignments)
    return result

@v1_router.put("/{batch_id}/refresh")
def refresh_annotators(
    batch_id: UUID,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    """Update the annotators pool. Use this endpoint to correct corrupted data"""
    run_id = get_run_id_by_pipeline_uuid(session, batch_id)
    deltalake = DeltalakeService(session=session, current_user=current_user)
    stats = deltalake.getAnnotatorStats(run_id)
    annotator_assignments = {stat['id']: stat['total'] for stat in stats}

    save_pipeline_annotator(
        db=session,
        annotator_assignments=annotator_assignments,
        pipeline_run_id=batch_id,
        assigned_at=datetime.now(ZoneInfo("Asia/Kuala_Lumpur")),  # You may want to set this to a specific datetime
        refresh_count=True
    )

    return True

@v1_router.delete("/{id}")
def delete(id: str, session: Session = Depends(get_session)):
    return True

@v1_router.get("/{batch_id}")
def get_annotators_for_batch(batch_id: UUID, session: Session = Depends(get_session)):
    annotators = get_pipeline_annotators(session, batch_id)
    return annotators

@v1_router.get("/{batch_id}/stats")
def get_annotator_stats(
    batch_id: UUID,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    run_id = get_run_id_by_pipeline_uuid(session, batch_id)
    service = DeltalakeService(session=session, current_user=current_user)
    return service.getAnnotatorStats(run_id)