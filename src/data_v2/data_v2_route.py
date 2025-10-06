# This is the data_v2_route module for the package
from fastapi import APIRouter, Depends, Body, File, UploadFile, Form, HTTPException, Query, Response, status
from fastapi.responses import StreamingResponse
from sqlmodel import Session
from src.utils.db import get_session
from src.utils.security import get_current_user
from src.user.user_model import User
from src.data_v2.data_v2_service import DataV2Service
from src.project.project_service import ProjectService
from src.data_v2.data_v2_schema import PipelineDataResponseV2, PipelineStatsResponseV2, BulkUpdateRequest, AnnotateDataRequestV2, AnnotateDataResponseV2, AnnotatorAssignmentsRequest, PipelineRenameRequest, PipelineRunDataHistoryItem, PipelineTemplateUpdateRequest, PipelineRunQAAssignmentRequest, PipelineRunQAAssignmentResponse, BulkDeleteRequest, BulkDeleteResponse, PipelineStatusUpdateRequest, PipelineStatusUpdateResponse, PipelineDetailsResponse
from src.utils.file import FileManager
from typing import List, Optional
import uuid
from uuid import UUID
import newrelic.agent
import logging
import json
import io

logger = logging.getLogger(__name__)

v1_router = APIRouter(prefix="/data_v2", tags=["Data_v2"])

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
    Upload a zip file containing JSON data to be processed and stored in pipeline_run_data table.
    
    The zip file should contain one or more JSON files with data records.
    Supports both JSON array format and newline-delimited JSON.
    
    All JSON data from the files will be stored in the pipeline_run_data table's 
    data_fields column, with automatic extraction of assignee information if present.
    
    Features:
    - Chunked processing for large files
    - Bulk database inserts for performance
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
        service = DataV2Service(session, current_user)
        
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

# Get all the pipeline runs (all data sets)
@v1_router.get("/pipeline")
@newrelic.agent.function_trace()
async def get_all_pipelines(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
    user_id: Optional[str] = Query(None),
    run_id: Optional[str] = Query(None),
    has_project: Optional[bool] = Query(None, description="Filter by project association: true=only datasets with projects, false=only datasets without projects, null=all datasets")
) -> List[dict]:
    """List all datasets from pipeline_run table, optionally filtered by user_id, run_id, and/or project association"""
    parsed_user_id = None
    if user_id:
        try:
            parsed_user_id = uuid.UUID(user_id)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid user_id format")
    
    # Create service instance
    service = DataV2Service(session, current_user)
    return service.get_all_pipelines(parsed_user_id, run_id, has_project)

@v1_router.get("/pipeline/{pipeline_run_id}", response_model=PipelineDetailsResponse)
async def get_pipeline_by_id(
    pipeline_run_id: uuid.UUID,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> PipelineDetailsResponse:
    """
    Get detailed information about a specific pipeline run.
    
    Returns comprehensive details including:
    - Pipeline metadata (run_id, run_name, modality, etc.)
    - Template information
    - Status (calculated from timestamps)
    - Total record count
    - Statistics breakdown by status
    
    Args:
        pipeline_run_id: The UUID of the pipeline run
        
    Returns:
        PipelineDetailsResponse with full pipeline information
        
    Raises:
        404: If pipeline run not found
        500: If error retrieving pipeline details
    """
    service = DataV2Service(session, current_user)
    return service.get_pipeline_by_id(pipeline_run_id)

@v1_router.put("/{id}")
def update(
    id: str,
    data_v2: str = Body(..., embed=True),
    session: Session = Depends(get_session)
):
    return None

@v1_router.delete("/pipeline/{pipeline_run_id}")
def delete_pipeline_run_endpoint(
    pipeline_run_id: uuid.UUID,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Delete a pipeline run and all associated data from MySQL tables only.
    
    This endpoint deletes data from:
    - pipeline_run_data_history (child records first)
    - pipeline_run_data (child records) 
    - pipeline_run (parent record)
    
    Note: This only deletes from MySQL tables, not from Delta Lake.
    
    Args:
        pipeline_run_id: The pipeline run ID (UUID)
        session: Database session dependency
        current_user: Current authenticated user dependency
        
    Returns:
        204 No Content on successful deletion
        404 if pipeline run not found
    """
    try:
        # Create service instance
        service = DataV2Service(session, current_user)
        
        # Attempt to delete the pipeline run
        success = service.delete_pipeline_run(pipeline_run_id)
        
        if not success:
            raise HTTPException(status_code=404, detail=f"Pipeline run {pipeline_run_id} not found or could not be deleted")
        
        # if success, also remove from its project if present
        project_service = ProjectService(session, current_user)
        project_service.remove_datasets_from_all_projects([pipeline_run_id])

        return Response(status_code=status.HTTP_204_NO_CONTENT)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in delete_pipeline_run endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")

@v1_router.get("/pipeline/{pipeline_run_id}/data", response_model=PipelineDataResponseV2)
def get_pipeline_data(
    pipeline_run_id: uuid.UUID,
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=1000, description="Number of records per page"),
    data_type: str = Query("sft", description="Data type: 'sft' or 'cpt'"),
    filters: Optional[str] = Query(
        None, 
        description="JSON string with filter parameters - "
                    "search: String to search in data_fields JSON; "
                    "status: Array of status values (e.g., 'in_progress', 'annotation_complete', 'ready_for_qa', 'qa_approve', 'rework', 'not_started'); "
                    "assignee: Array of assignee UUIDs; "
                    "reviewer: Array of reviewer UUIDs; "
                    "Any other field: Array of values to filter by matching field in data_fields JSON (e.g., year_level, subject, domain, task, etc.)"
    ),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Get paginated data from pipeline_run_data table for a specific pipeline run.
    
    Args:
        pipeline_run_id: The pipeline run ID (database UUID)
        page: Page number
        page_size: Number of records per page (default: 10, max: 1000)
        data_type: Data type: 'sft' or 'cpt' (default: 'sft') - kept for compatibility
        filters: JSON string with filter parameters:
            - search: String to search in data_fields JSON content
            - status: Array of status values to filter by status column
            - assignee: Array of assignee UUIDs to filter by assignee column
            - reviewer: Array of reviewer UUIDs to filter by reviewer column
            - Any other field: Array of values to filter by matching field in data_fields JSON
    
    Returns:
        Paginated database data from pipeline_run_data table
    """
    try:
        # Validate pagination parameters
        if page < 1:
            raise HTTPException(status_code=400, detail="Page must be >= 1")
        if page_size < 1 or page_size > 1000:
            raise HTTPException(status_code=400, detail="Page size must be between 1 and 1000")
        
        # Parse filters if provided
        filter_dict = None
        if filters:
            try:
                filter_dict = json.loads(filters)
            except json.JSONDecodeError:
                raise HTTPException(status_code=400, detail="Invalid JSON format for filters")
            except Exception as e:
                raise HTTPException(status_code=400, detail=f"Invalid filter parameters: {str(e)}")
        
        service = DataV2Service(session, current_user)
        return service.get_pipeline_data(pipeline_run_id, page, page_size, data_type, filter_dict)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting pipeline data: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


@v1_router.get("/pipeline/{pipeline_run_id}/stats", response_model=PipelineStatsResponseV2)
def get_pipeline_stats(
    pipeline_run_id: uuid.UUID,
    filters: Optional[str] = Query(
        None, 
        description="JSON string with filter parameters - "
                    "search: String to search in data_fields JSON; "
                    "status: Array of status values (e.g., 'in_progress', 'annotation_complete', 'ready_for_qa', 'qa_approve', 'rework', 'not_started'); "
                    "assignee: Array of assignee UUIDs; "
                    "reviewer: Array of reviewer UUIDs; "
                    "Any other field: Array of values to filter by matching field in data_fields JSON (e.g., year_level, subject, domain, task, etc.)"
    ),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Get statistics for a pipeline run including status counts.
    
    This endpoint reads data from the pipeline_run_data table (database) and 
    calculates counts for each status, with optional filtering.
    
    Args:
        pipeline_run_id: The pipeline run ID to get stats for
        filters: Optional JSON string with filter parameters
                - search: String to search in data_fields JSON
                - status: Array of status values
                - assignee: Array of assignee UUIDs
                - reviewer: Array of reviewer UUIDs
        
    Returns:
        Statistics including total count and breakdown by status
    """
    try:
        # Parse filters if provided
        filter_dict = None
        if filters:
            try:
                filter_dict = json.loads(filters)
            except json.JSONDecodeError:
                raise HTTPException(status_code=400, detail="Invalid JSON format for filters")
            except Exception as e:
                raise HTTPException(status_code=400, detail=f"Invalid filter parameters: {str(e)}")
        
        # Create service instance
        service = DataV2Service(session, current_user)
        
        # Get stats from service method
        stats = service.get_pipeline_stats(pipeline_run_id, filter_dict)
        
        return stats
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting pipeline stats: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get pipeline stats: {str(e)}")


@v1_router.post("/pipeline/{pipeline_run_id}/bulk-update")
def bulk_update(
    pipeline_run_id: uuid.UUID,
    request: BulkUpdateRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Bulk update multiple fields for multiple records in a pipeline.
    
    Updates the pipeline_run_data table fields (assignee, reviewer, status) for the specified record IDs.
    Only fields provided in the request will be updated.
    
    Args:
        pipeline_run_id: The pipeline run ID
        request: Request containing optional new_assignee, new_reviewer, new_status and list of questions (pipeline_run_data.id)
        session: Database session dependency
        current_user: Current authenticated user dependency
    
    Returns:
        Success status and number of updated records
    """
    try:
        # Create service instance
        service = DataV2Service(session, current_user)
        
        # Call the service method to perform bulk update
        result = service.bulk_update(
            pipeline_run_id=pipeline_run_id,
            new_assignee=request.new_assignee,
            new_reviewer=request.new_reviewer,
            new_status=request.new_status,
            questions=request.questions
        )
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in bulk update endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


@v1_router.delete("/pipeline/{pipeline_run_id}/bulk-delete")
def bulk_delete_questions(
    pipeline_run_id: uuid.UUID,
    request: BulkDeleteRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> BulkDeleteResponse:
    """
    Bulk soft delete multiple questions from a pipeline.
    
    Sets deleted=1 for records in the pipeline_run_data table for the specified question IDs.
    This is a soft delete operation - records are marked as deleted but not removed from the database.
    
    Args:
        pipeline_run_id: The pipeline run ID
        request: Request containing list of question_ids (pipeline_run_data.id) to soft delete
        session: Database session dependency
        current_user: Current authenticated user dependency
    
    Returns:
        BulkDeleteResponse with success status and number of soft deleted records
    """
    try:
        # Create service instance
        service = DataV2Service(session, current_user)
        
        # Call the service method to perform bulk delete
        deleted_count = service.bulk_delete_questions(
            pipeline_run_id=pipeline_run_id,
            question_ids=request.question_ids
        )
        
        return BulkDeleteResponse(
            success=True,
            message=f"Successfully deleted {deleted_count} questions",
            deleted_count=deleted_count
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in bulk delete endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


@v1_router.get("/pipeline/{pipeline_run_id}/annotator-stats")
def get_pipeline_run_annotator_stats(
    pipeline_run_id: uuid.UUID,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Get annotator statistics for a pipeline run by user_id.
    
    Returns stats for each annotator including counts by status and completion rate.
    Retrieves data from the pipeline_run_data table (database) instead of Delta Lake.
    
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
        service = DataV2Service(session, current_user)
        
        # Get annotator stats for the pipeline run
        result = service.get_pipeline_run_annotator_stats(pipeline_run_id=pipeline_run_id)
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in get_pipeline_run_annotator_stats endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get annotator stats: {str(e)}")


# Update pipeline annotation status endpoint
@v1_router.put("/pipeline/{pipeline_run_id}/annotation/status")
def update_pipeline_status_endpoint(
    pipeline_run_id: UUID,
    request: PipelineStatusUpdateRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Update pipeline run date fields (start_at, end_at, close_at).
    
    Args:
        pipeline_run_id: The pipeline run ID
        request: Request body containing optional start_at, end_at, close_at fields
        session: Database session
        current_user: Current authenticated user
        
    Returns:
        Updated pipeline run information
    """
    service = DataV2Service(session, current_user)
    
    # Check which fields were provided in the request (including explicit None/null values)
    request_dict = request.dict(exclude_unset=True)
    
    # Build fields dictionary for service call
    fields_to_update = {}
    if 'start_at' in request_dict:
        fields_to_update["start_at"] = request.start_at
    if 'end_at' in request_dict:
        fields_to_update["end_at"] = request.end_at
    if 'close_at' in request_dict:
        fields_to_update["close_at"] = request.close_at
    if 'template_id' in request_dict:
        fields_to_update["template_id"] = UUID(request.template_id) if request.template_id else None
    
    if not fields_to_update:
        return PipelineStatusUpdateResponse(
            success=False,
            message="No fields to update",
            updated_fields={}
        )
    
    # Single service call to update all fields in one transaction
    result = service.update_pipeline_date_field(pipeline_run_id, fields_to_update)
    
    field_names = ", ".join(fields_to_update.keys())
    return PipelineStatusUpdateResponse(
        success=True,
        message=f"Successfully updated {field_names}",
        updated_fields=result["updated_fields"]
    )


# NOTE: Old stop and close endpoints have been replaced by the unified PUT /status endpoint above
# The new endpoint handles all date field updates (start_at, end_at, closed_at)


@v1_router.post("/annotate", response_model=AnnotateDataResponseV2)
def annotate_data(
    request: AnnotateDataRequestV2,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Annotate data by updating the pipeline_run_data record with template field values.
    
    This endpoint allows annotators to submit updates for specific data records.
    The updates are stored in the template_fields JSON column of pipeline_run_data table.
    
    Args:
        request: Contains question_id (pipeline_run_data.id) and annotated_data (template fields)
        
    Returns:
        Success response with update record ID
    """
    try:
        # Create service instance
        service = DataV2Service(session, current_user)
        
        # Call the service method to update the record
        result = service.annotate_data(
            question_id=request.question_id,
            annotated_data=request.annotated_data
        )
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in annotate_data endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to annotate data: {str(e)}")


@v1_router.post("/pipeline/{pipeline_run_id}/assign-annotators")
def allocate_annotators_to_pipeline_run(
    pipeline_run_id: UUID,
    request: AnnotatorAssignmentsRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Allocate annotators to a pipeline run by updating the pipeline_run_data table.
    
    This endpoint assigns unassigned questions (where assignee is NULL) to specified annotators by randomly
    selecting the specified number of questions and updating their assignee field.
    
    Args:
        pipeline_run_id: The pipeline run ID (UUID)
        annotator_assignments: Dictionary mapping user_uuid to question count
                
    Returns:
        Success response with allocation summary
    """
    try:
        # Create service instance
        service = DataV2Service(session, current_user)
        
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


@v1_router.put("/pipeline/{pipeline_run_id}/rename")
async def update_pipeline_name_endpoint(
    pipeline_run_id: UUID,
    request: PipelineRenameRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
) -> dict:
    """
    Update the name of a pipeline run.
    
    Args:
        pipeline_run_id: The pipeline run ID (UUID)
        request: Request containing the new run_name
        session: Database session
        current_user: Current authenticated user
        
    Returns:
        Updated pipeline run information with id, run_id, run_name, and updated_at
    """
    try:
        # Create service instance
        service = DataV2Service(session, current_user)
        
        # Update the pipeline name
        result = service.update_pipeline_name(pipeline_run_id, request.run_name)
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in update_pipeline_name endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to update pipeline name: {str(e)}")


@v1_router.get("/pipeline/{pipeline_run_id}/preview-image")
def preview_image(
    pipeline_run_id: UUID,
    file: str,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Preview an image stored in MinIO or local storage under the deltalake bucket.
    
    Args:
        pipeline_run_id: The pipeline run ID (UUID)
        file: The relative file path (e.g., './images/T3/T3_Sejarah_SMK/page_64.png')
        
    Returns:
        The image as an HTTP response.
    """
    try:
        # Create service instance to get the run_id
        service = DataV2Service(session, current_user)
        run_id = service.get_run_id_by_pipeline_id(pipeline_run_id)
        
        # Clean the file path
        clean_file = file.lstrip("./")
        minio_path = f"file/sft/{run_id}/{clean_file}"
        
        # Get the image using FileManager
        fm = FileManager(disk="deltalake", storage_type="minio")
        try:
            content, media_type = fm.get_image_bytes(minio_path)
            return Response(content, media_type=media_type)
        except Exception as e:
            raise HTTPException(status_code=404, detail=f"Image not found or error: {str(e)}")
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in preview_image endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to preview image: {str(e)}")


@v1_router.get("/pipeline_run_data/{pipeline_run_data_id}/history", response_model=List[PipelineRunDataHistoryItem])
def get_edit_history(
    pipeline_run_data_id: UUID,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """
    Get edit history for a specific pipeline_run_data record from the history table.
    
    Args:
        pipeline_run_data_id: The pipeline run data ID (UUID)
        
    Returns:
        List of edit history records for the pipeline_run_data, focusing on template_fields changes
    """
    try:
        # Create service instance
        service = DataV2Service(session, current_user)
        
        # Get edit history from service method
        history = service.get_pipeline_run_data_history(pipeline_run_data_id)
        
        return history
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in get_edit_history endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get edit history: {str(e)}")

@v1_router.put("/pipeline/{pipeline_run_id}/template")
async def update_pipeline_template_endpoint(
    pipeline_run_id: UUID,
    request: PipelineTemplateUpdateRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
) -> dict:
    """
    Update the template_id of a pipeline run.
    
    Args:
        pipeline_run_id: The pipeline run ID (UUID)
        request: Request containing the new template_id
        session: Database session
        current_user: Current authenticated user
        
    Returns:
        Updated pipeline run information with id, run_id, template_id, and updated_at
    """
    try:
        # Create service instance
        service = DataV2Service(session, current_user)
        
        # Update the pipeline template
        result = service.update_pipeline_template(pipeline_run_id, request.template_id)
        
        return result
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in update_pipeline_template endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to update pipeline template: {str(e)}")


@v1_router.post("/pipeline/{pipeline_run_id}/qa/assign", response_model=PipelineRunQAAssignmentResponse)
def assign_qa_to_pipeline_run(
    pipeline_run_id: UUID,
    request: PipelineRunQAAssignmentRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Assign QA reviewers to pipeline run data records.
    
    This endpoint assigns QA reviewers to randomly selected records with 
    status 'annotation_complete' in the pipeline_run_data table.
    
    Args:
        pipeline_run_id: The pipeline run ID (UUID)
        request: Contains qa_assignments mapping user_uuid to count
        session: Database session dependency
        current_user: Current authenticated user dependency
        
    Returns:
        Success response with number of updated records
        
    Body format:
        {
            "qa_assignments": {"user_uuid": number_of_records, ...}
        }
    """
    try:        
        # Create service instance
        service = DataV2Service(session, current_user)
        
        # Call the service method to assign QA reviewers
        result = service.assign_qa_reviewers(
            qa_assignments=request.qa_assignments,
            pipeline_run_id=pipeline_run_id
        )
        
        return PipelineRunQAAssignmentResponse(**result)
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in assign_qa_to_pipeline_run endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to assign QA reviewers: {str(e)}")


@v1_router.delete("/pipeline/{pipeline_run_id}/bulk-cleanup")
def bulk_delete_by_criteria(
    pipeline_run_id: uuid.UUID,
    status: Optional[List[str]] = Query(None, description="List of status values to filter by"),
    unassigned: Optional[bool] = Query(None, description="Filter for records where assignee is null/empty"),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> BulkDeleteResponse:
    """
    Delete records from pipeline_run_data table based on filter criteria.
    
    This endpoint allows deleting records based on:
    - status: Records with specified status values
    - assignee_is_null: Records where assignee is null or empty
    
    At least one filter parameter must be provided.
    
    Args:
        status: Optional list of status values to filter by (e.g., ['not_started', 'in_progress'])
        assignee_is_null: Optional boolean to filter for records where assignee is null/empty
        session: Database session dependency
        current_user: Current authenticated user dependency
    
    Returns:
        BulkDeleteResponse with success status and number of deleted records
    """
    try:
        # Validate that at least one filter parameter is provided
        if not status and unassigned is None:
            raise HTTPException(
                status_code=400, 
                detail="At least one filter parameter must be provided (status or assignee_is_null)"
            )
        
        # Create service instance
        service = DataV2Service(session, current_user)
        
        # Call the service method to perform bulk delete by criteria
        deleted_count = service.bulk_delete_by_criteria(
            pipeline_run_id=pipeline_run_id,
            status_filter=status,
            unassigned=unassigned
        )
        
        return BulkDeleteResponse(
            success=True,
            message=f"Successfully deleted {deleted_count} records",
            deleted_count=deleted_count
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in bulk_delete_by_criteria endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


@v1_router.get("/pipeline/{pipeline_run_id}/download")
def download(
    pipeline_run_id: str,
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    service = DataV2Service(session, current_user)
    pipeline_id = uuid.UUID(pipeline_run_id)
    zip_filename, zip_bytes = service.download(pipeline_id)
    if not zip_bytes:
        return {"error": "Batch folder not found or empty"}
    return StreamingResponse(
        io.BytesIO(zip_bytes),
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{zip_filename}"'}
    )

