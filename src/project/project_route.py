# This is the project_route module for the package

from fastapi import APIRouter, Depends, Query, HTTPException
from sqlmodel import Session
from typing import Optional, List
import uuid

from src.utils.db import get_session
from src.utils.security import get_current_user
from src.user.user_model import User
from src.project.project_service import ProjectService
from src.project.project_schema import (
    ProjectCreate,
    ProjectUpdate,
    ProjectResponse,
    ProjectResponseWithDatasets,
    ProjectListResponse,
    ProjectDetailResponse,
    AddDatasetToProjectRequest,
    RemoveDatasetFromProjectRequest
)
import logging

logger = logging.getLogger(__name__)

v1_router = APIRouter(prefix="/projects", tags=["Projects"])


@v1_router.get("", response_model=ProjectListResponse)
def get_projects(
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Number of projects per page"),
    status: Optional[str] = Query(None, description="Filter by status: 'active' or 'inactive' or 'closed'"),
    search: Optional[str] = Query(None, description="Search projects by name"),
    include: Optional[str] = Query(None, description="Include related data: 'datasets'"),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Get paginated list of annotation projects.
    
    Supports filtering by status and searching by name.
    Use include=datasets to include datasets in the response.
    """
    try:
        service = ProjectService(session, current_user)
        include_datasets = include == "datasets"
        return service.get_projects(
            page=page, 
            page_size=page_size, 
            status=status, 
            search=search, 
            include_datasets=include_datasets
        )
    except Exception as e:
        logger.error(f"Error in get_projects endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


@v1_router.get("/{project_id}", response_model=ProjectDetailResponse)
def get_project(
    project_id: uuid.UUID,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Get detailed information about a specific annotation project.
    
    Returns project details including associated datasets.
    """
    try:
        service = ProjectService(session, current_user)
        return service.get_project(project_id)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in get_project endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


@v1_router.post("", response_model=ProjectResponse)
def create_project(
    project_data: ProjectCreate,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Create a new annotation project.
    
    Creates a new annotation project with the provided name, description, and status.
    """
    try:
        service = ProjectService(session, current_user)
        return service.create_project(project_data)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in create_project endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


@v1_router.put("/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: uuid.UUID,
    project_data: ProjectUpdate,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Update an existing annotation project.
    
    Updates the name, description, and/or status of the annotation project.
    """
    try:
        service = ProjectService(session, current_user)
        return service.update_project(project_id, project_data)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in update_project endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


@v1_router.delete("/{project_id}")
def delete_project(
    project_id: uuid.UUID,
    force: bool = False,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Delete an annotation project.
    
    Deletes the annotation project. If force=true, will also delete all associated datasets.
    Otherwise, project must have no associated datasets.
    """
    try:
        service = ProjectService(session, current_user)
        success = service.delete_project(project_id, force=force)
        return {"success": success, "message": "Project deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in delete_project endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


@v1_router.post("/{project_id}/datasets", response_model=ProjectDetailResponse)
def add_datasets_to_project(
    project_id: uuid.UUID,
    request: AddDatasetToProjectRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Add datasets to an annotation project.
    
    Associates the specified datasets (pipeline runs) with the annotation project.
    """
    try:
        service = ProjectService(session, current_user)
        return service.add_datasets_to_project(project_id, request.pipeline_run_ids)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in add_datasets_to_project endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


@v1_router.delete("/{project_id}/datasets", response_model=ProjectDetailResponse)
def remove_datasets_from_project(
    project_id: uuid.UUID,
    request: RemoveDatasetFromProjectRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user)
):
    """
    Remove datasets from an annotation project.
    
    Removes the association between the specified datasets and the annotation project.
    """
    try:
        service = ProjectService(session, current_user)
        return service.remove_datasets_from_project(project_id, request.pipeline_run_ids)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in remove_datasets_from_project endpoint: {e}")
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")

