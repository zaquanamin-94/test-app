from fastapi import APIRouter, Depends, File, UploadFile, Form, HTTPException, Query
from sqlmodel import Session
from typing import Optional, Dict
from collections import defaultdict
from pydantic import BaseModel
from src.utils.db import get_session
from src.utils.security import get_current_user
from src.user.user_model import User
from src.data.data_service import DataService
from src.data.data_schema import PipelineDataResponse, AnnotateDataRequest, AnnotateDataResponse, SyncStatusResponse, PipelineStatsResponse, BulkAssigneeUpdatePayload, BulkAnnotateDataRequest
from src.data.data_model import PipelineRunAuditTrail
from src.deltalake.deltalake_model import filterPayload
from src.annotator.annotator_model import PipelineRunAnnotatorUpdates
from src.annotator.annotator_service import save_pipeline_annotator
from datetime import datetime
from zoneinfo import ZoneInfo
import logging
import json
from uuid import UUID

logger = logging.getLogger(__name__)

v1_router = APIRouter(prefix="/data", tags=["Data"])

@v1_router.post("/upload")
async def upload_data(
    file: UploadFile = File(..., description="Zip file containing JSON data"),
    run_id: str = Form(..., description="Run ID for this batch"),
    run_name: str = Form(..., description="Run name for tracking"),
    modality: str = Form(..., description="Data modality: 'text', 'visual', or 'audio'"),
    data_type: str = Form("sft", description="Data type: 'sft' or 'cpt' (default: 'sft')"),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Upload a zip file containing JSON data to be processed and stored in Delta table.
    
    The zip file should contain one or more JSON files with data records.
    Supports both JSON array format and newline-delimited JSON.
    
    Features:
    - Chunked processing for large files
    - Automatic backup of original zip file
    - Progress tracking with metrics
    - Memory-efficient streaming
    """
    try:
        # Validate file type
        if not file.filename.endswith('.zip'):
            raise HTTPException(status_code=400, detail="File must be a ZIP file")
        
        # Validate modality
        if modality not in ['text', 'visual', 'audio']:
            raise HTTPException(status_code=400, detail="modality must be 'text', 'visual', or 'audio'")
        
        # Create service instance
        service = DataService(session, current_user)
        
        # Process the upload
        result = await service.upload(
            file=file,
            data_type=data_type,
            run_id=run_id,
            run_name=run_name,
            modality=modality
        )
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in upload endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")

@v1_router.get("/table/{data_type}/{run_id}")
def get_table_info(
    data_type: str,
    run_id: str,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Get information about a Delta table.
    
    Returns metadata including version, file count, and row count.
    Note: Row count might be slow for very large tables.
    """
    try:
        service = DataService(session, current_user)
        return service.get_table_info(data_type, run_id)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting table info: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")

@v1_router.get("/pipeline/{run_id}")
def get_pipeline_run(
    run_id: str,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Get pipeline run information from database.
    
    Returns detailed information about the pipeline run including
    metadata, status, and creation information.
    """
    try:
        service = DataService(session, current_user)
        return service.get_pipeline_run(run_id)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting pipeline run: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")

@v1_router.get("/pipeline/{pipeline_run_id}/data", response_model=PipelineDataResponse)
def get_pipeline_data(
    pipeline_run_id: UUID,
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=1000, description="Number of records per page"),
    data_type: str = Query("sft", description="Data type: 'sft' or 'cpt'"),
    filters: Optional[str] = Query(
        None, 
        description="JSON string with filter parameters - "
                    "search: String to search in internal_uuid, text, question, answer; "
                    "status: Array of status values (e.g., 'in_progress', 'annotation_complete', 'ready_for_qa', 'qa_approve', 'rework', 'not_started', 'unassigned'); "
                    "assignee: Array of assignee UUIDs to filter by dot_assignee"
    ),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Get paginated data from delta table for a specific pipeline run.
    
    Args:
        pipeline_run_id: The pipeline run ID (database UUID)
        page: Page number
        page_size: Number of records per page (default: 10, max: 1000)
        data_type: "Data type: 'sft' or 'cpt' (default: 'sft')"
        filters: JSON string with filter parameters:
            - search: String to search in internal_uuid, text, question, answer
            - status: Array of status values to filter by dot_status (see 'in_progress', 'annotation_complete', 'ready_for_qa', 'qa_approve', 'rework', 'not_started', 'unassigned")
            - assignee: Array of assignee UUIDs to filter by dot_assignee
    
    Returns:
        Paginated delta table data
    """
    try:
        # Validate pagination parameters
        if page < 1:
            raise HTTPException(status_code=400, detail="Page must be >= 1")
        if page_size < 1 or page_size > 1000:
            raise HTTPException(status_code=400, detail="Page size must be between 1 and 1000")
        
        # Parse filters if provided
        filter_payload = None
        if filters:
            try:
                filters_dict = json.loads(filters)
                filter_payload = filterPayload(**filters_dict)
            except json.JSONDecodeError:
                raise HTTPException(status_code=400, detail="Invalid JSON format for filters")
            except Exception as e:
                raise HTTPException(status_code=400, detail=f"Invalid filter parameters: {str(e)}")
        
        service = DataService(session, current_user)
        return service.read_delta_by_pipeline_id(pipeline_run_id, page, page_size, data_type, filter_payload)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting pipeline data: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


@v1_router.post("/annotate", response_model=AnnotateDataResponse)
def annotate_data(
    request: AnnotateDataRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Annotate data by creating an update record in pipeline_run_annotator_updates table.
    
    This endpoint allows annotators to submit updates for specific data records.
    The updates are stored in a separate table and will be processed by the Spark job
    to update the Delta table.
    
    Args:
        request: Contains pipeline_run_id, internal_uuid, and updated_data
        
    Returns:
        Success response with update record ID
    """
    try:
        # Create service instance
        service = DataService(session, current_user)
        
        # Transform the updated_data based on annotation template
        transformed_data = service.transform_annotation_data(
            pipeline_run_id=request.pipeline_run_id,
            updated_data=request.updated_data
        )
        
        # Update pipeline_run_annotator table if dot_assignee is in transformed_data
        if "dot_assignee" in transformed_data:
            annotator_id = transformed_data["dot_assignee"]
            if annotator_id and annotator_id != "None" and annotator_id is not None:
                save_pipeline_annotator(
                    db=session,
                    annotator_assignments={annotator_id: 1},
                    pipeline_run_id=request.pipeline_run_id,
                    assigned_at=datetime.now(ZoneInfo("Asia/Shanghai")),
                    refresh_count=False
                )
                logger.info(f"Updated pipeline_run_annotator for annotator {annotator_id}")
        
        # Check if a record with the same pipeline_run_id, internal_uuid, and pending merge_status exists
        existing_record = session.query(PipelineRunAnnotatorUpdates).filter(
            PipelineRunAnnotatorUpdates.pipeline_run_id == request.pipeline_run_id,
            PipelineRunAnnotatorUpdates.internal_uuid == request.internal_uuid,
            PipelineRunAnnotatorUpdates.merge_status == "pending"
        ).first()
        
        if existing_record:
            # Update existing record
            existing_record.payload = {
                "updated_data": transformed_data,
                "updated_fields": request.updated_fields or []
            }
            existing_record.updated_by = current_user.id
            existing_record.updated_at = datetime.now(ZoneInfo("Asia/Shanghai"))

            session.commit()
            session.refresh(existing_record)

            logger.info(f"Updated annotator record {existing_record.id} for pipeline_run_id {request.pipeline_run_id} and internal_uuid {request.internal_uuid}")
            
            # Create audit trail entry
            edit_log = service.create_audit_trail_edit_log(
                updated_data=request.updated_data,
                updated_fields=request.updated_fields or []
            )
            
            audit_trail = PipelineRunAuditTrail(
                pipeline_run_id=request.pipeline_run_id,
                internal_uuid=request.internal_uuid,
                edit_log=edit_log,
                created_by=current_user.id
            )
            
            session.add(audit_trail)
            session.commit()
            logger.info(f"Created audit trail entry for pipeline_run_id {request.pipeline_run_id} and internal_uuid {request.internal_uuid}")
            
            return AnnotateDataResponse(
                success=True,
                message="Annotation update updated successfully",
                update_id=existing_record.id
            )
        else:
            # Create new annotator update record with transformed data
            update_record = PipelineRunAnnotatorUpdates(
                pipeline_run_id=request.pipeline_run_id,
                internal_uuid=request.internal_uuid,
                payload={
                    "updated_data": transformed_data,
                    "updated_fields": request.updated_fields or []
                },
                updated_by=current_user.id
            )
            
            # Add to session and commit
            session.add(update_record)
            session.commit()
            session.refresh(update_record)
            
            logger.info(f"Created annotator update record {update_record.id} for pipeline_run_id {request.pipeline_run_id}")
            
            # Create audit trail entry
            edit_log = service.create_audit_trail_edit_log(
                updated_data=request.updated_data,
                updated_fields=request.updated_fields or []
            )
            
            audit_trail = PipelineRunAuditTrail(
                pipeline_run_id=request.pipeline_run_id,
                internal_uuid=request.internal_uuid,
                edit_log=edit_log,
                created_by=current_user.id
            )
            
            session.add(audit_trail)
            session.commit()
            logger.info(f"Created audit trail entry for pipeline_run_id {request.pipeline_run_id} and internal_uuid {request.internal_uuid}")
            
            return AnnotateDataResponse(
                success=True,
                message="Annotation update recorded successfully",
                update_id=update_record.id
            )
        
    except Exception as e:
        session.rollback()
        logger.error(f"Error creating annotator update: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to record annotation update: {str(e)}")

@v1_router.get("/pipeline/{pipeline_run_id}/stats", response_model=PipelineStatsResponse)
def get_pipeline_stats(
    pipeline_run_id: UUID,
    filters: Optional[str] = Query(
        None, 
        description="JSON string with filter parameters - "
                    "search: String to search in internal_uuid, text, question, answer; "
                    "status: Array of status values (e.g., 'in_progress', 'annotation_complete', 'ready_for_qa', 'qa_approve', 'rework', 'not_started', 'unassigned'); "
                    "assignee: Array of assignee UUIDs to filter by dot_assignee"
    ),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Get statistics for a pipeline run including status counts.
    
    This endpoint:
    1. Reads data from Delta table
    2. Merges pending updates from pipeline_run_annotator_updates
    3. Applies filters if provided
    4. Calculates counts for each status
    
    Args:
        pipeline_run_id: The pipeline run ID to get stats for
        filters: Optional JSON string with filter parameters
        
    Returns:
        Statistics including total count and breakdown by status
    """
    try:
        # Parse filters if provided
        filter_payload = None
        if filters:
            try:
                filters_dict = json.loads(filters)
                filter_payload = filterPayload(**filters_dict)
            except json.JSONDecodeError:
                raise HTTPException(status_code=400, detail="Invalid JSON format for filters")
            except Exception as e:
                raise HTTPException(status_code=400, detail=f"Invalid filter parameters: {str(e)}")
        
        # Create service instance
        service = DataService(session, current_user)
        
        # Get stats from service method
        stats = service.get_pipeline_stats(pipeline_run_id, filter_payload)
        
        return stats
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting pipeline stats: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get pipeline stats: {str(e)}")


class AnnotatorAssignmentsRequest(BaseModel):
    annotator_assignments: Dict[str, int]

@v1_router.post("/pipeline/{pipeline_run_id}/assign-annotators")
def allocate_annotators_to_pipeline_run(
    pipeline_run_id: UUID,
    request: AnnotatorAssignmentsRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Allocate annotators to a pipeline run by updating the Delta table directly.
    
    This endpoint assigns unassigned questions to specified annotators by creating
    a single parquet file with all assignment updates in the Delta table.
    
    Args:
        pipeline_run_id: The pipeline run ID (UUID)
        annotator_assignments: Dictionary mapping user_id to question count
                
    Returns:
        Success response with allocation summary
    """
    try:
        # Create service instance
        service = DataService(session, current_user)
        
        # Allocate annotators to the pipeline run
        result = service.allocate_annotators_to_pipeline_run(
            annotator_assignments=request.annotator_assignments,
            pipeline_run_id=pipeline_run_id
        )
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in allocate_annotators_to_pipeline_run endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to allocate annotators: {str(e)}")


@v1_router.post("/pipeline/{pipeline_run_id}/bulk-assign-annotators")
def bulk_assign_annotators(
    pipeline_run_id: UUID,
    request: BulkAnnotateDataRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Bulk annotate data by creating multiple update records in pipeline_run_annotator_updates table.
    
    This endpoint allows bulk submission of annotation updates for multiple data records.
    Each annotation in the array is processed and stored in the pipeline_run_annotator_updates table
    and will be processed by the Spark job to update the Delta table.
    
    Args:
        pipeline_run_id: The pipeline run ID (UUID)
        request: Contains array of AnnotateDataRequest objects
                
    Returns:
        Success response with bulk annotation summary
    """
    try:
        # Create service instance
        service = DataService(session, current_user)
        
        # Track results
        successful_updates = []
        failed_updates = []
        
        # Track annotator assignments for pipeline_run_annotator updates
        annotator_assignments = defaultdict(int)
        
        # Process each annotation request
        for annotation in request.annotations:
            try:
                # Validate pipeline_run_id matches
                if annotation.pipeline_run_id != pipeline_run_id:
                    failed_updates.append({
                        "internal_uuid": str(annotation.internal_uuid),
                        "error": "pipeline_run_id in annotation does not match endpoint parameter"
                    })
                    continue
                
                # Transform the updated_data based on annotation template
                transformed_data = service.transform_annotation_data(
                    pipeline_run_id=annotation.pipeline_run_id,
                    updated_data=annotation.updated_data
                )
                
                # Check if a record with the same pipeline_run_id, internal_uuid, and pending merge_status exists
                existing_record = session.query(PipelineRunAnnotatorUpdates).filter(
                    PipelineRunAnnotatorUpdates.pipeline_run_id == annotation.pipeline_run_id,
                    PipelineRunAnnotatorUpdates.internal_uuid == annotation.internal_uuid,
                    PipelineRunAnnotatorUpdates.merge_status == "pending"
                ).first()
                
                if existing_record:
                    # Update existing record
                    existing_record.payload = {
                        "updated_data": transformed_data,
                        "updated_fields": annotation.updated_fields or []
                    }
                    existing_record.updated_by = current_user.id
                    existing_record.updated_at = datetime.now(ZoneInfo("Asia/Shanghai"))
                    
                    successful_updates.append({
                        "internal_uuid": str(annotation.internal_uuid),
                        "update_id": str(existing_record.id),
                        "action": "updated"
                    })
                    
                    # Track annotator assignment if dot_assignee is in transformed_data
                    if "dot_assignee" in transformed_data:
                        annotator_id = transformed_data["dot_assignee"]
                        if annotator_id:
                            annotator_assignments[annotator_id] += 1
                else:
                    # Create new annotator update record with transformed data
                    update_record = PipelineRunAnnotatorUpdates(
                        pipeline_run_id=annotation.pipeline_run_id,
                        internal_uuid=annotation.internal_uuid,
                        payload={
                            "updated_data": transformed_data,
                            "updated_fields": annotation.updated_fields or []
                        },
                        updated_by=current_user.id
                    )
                    
                    # Add to session
                    session.add(update_record)
                    session.flush()  # Flush to get the ID without committing
                    
                    successful_updates.append({
                        "internal_uuid": str(annotation.internal_uuid),
                        "update_id": str(update_record.id),
                        "action": "created"
                    })
                    
                    # Track annotator assignment if dot_assignee is in transformed_data
                    if "dot_assignee" in transformed_data:
                        annotator_id = transformed_data["dot_assignee"]
                        if annotator_id:
                            annotator_assignments[annotator_id] += 1
                    
            except Exception as e:
                failed_updates.append({
                    "internal_uuid": str(annotation.internal_uuid),
                    "error": str(e)
                })
                logger.error(f"Error processing annotation for internal_uuid {annotation.internal_uuid}: {e}")
        
        # Commit all successful updates
        if successful_updates:
            session.commit()
            
            # Update pipeline_run_annotator table with assignment counts
            if annotator_assignments:
                save_pipeline_annotator(
                    db=session,
                    annotator_assignments=dict(annotator_assignments),
                    pipeline_run_id=pipeline_run_id,
                    assigned_at=datetime.now(ZoneInfo("Asia/Shanghai")),
                    refresh_count=False
                )
                logger.info(f"Updated pipeline_run_annotator for {len(annotator_assignments)} annotators")
            
            logger.info(f"Bulk annotation completed: {len(successful_updates)} successful, {len(failed_updates)} failed")
        else:
            session.rollback()
            
        return {
            "success": len(successful_updates) > 0,
            "message": f"Bulk annotation completed: {len(successful_updates)} successful, {len(failed_updates)} failed",
            "successful_updates": successful_updates,
            "failed_updates": failed_updates,
            "total_processed": len(request.annotations),
            "total_successful": len(successful_updates),
            "total_failed": len(failed_updates)
        }
        
    except Exception as e:
        session.rollback()
        logger.error(f"Error in bulk_assign_annotators endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to bulk assign annotators: {str(e)}")


@v1_router.get("/pipeline/{pipeline_run_id}/annotator-stats")
def get_pipeline_run_annotator_stats(
    pipeline_run_id: UUID,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Get annotator statistics for a pipeline run by user_id.
    
    Returns stats for each annotator including counts by status and completion rate.
    Merges pending updates from pipeline_run_annotator_updates table with delta table data.
    
    Args:
        pipeline_run_id: The pipeline run ID (UUID)
                
    Returns:
        List of annotator statistics with the following structure for each annotator:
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
        }
    """
    try:
        # Create service instance
        service = DataService(session, current_user)
        
        # Get annotator stats for the pipeline run
        result = service.get_pipeline_run_annotator_stats(pipeline_run_id=pipeline_run_id)
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in get_pipeline_run_annotator_stats endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get annotator stats: {str(e)}")

@v1_router.get("/pipeline/{pipeline_run_id}/logs/{question_id}")
def get_edit_history(
    pipeline_run_id: UUID,
    question_id: str,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Get edit history for a specific question from Delta Lake history.
    
    Args:
        pipeline_run_id: The pipeline run ID (UUID)
        question_id: The internal_uuid of the question
        
    Returns:
        List of edit history records for the question
    """
    try:
        # Create service instance
        service = DataService(session, current_user)
        
        # Get edit history from service method
        history = service.get_question_edit_history(pipeline_run_id, question_id)
        
        return history
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in get_edit_history endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get edit history: {str(e)}")