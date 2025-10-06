# This is the project_service module for the package

from typing import List, Optional
from sqlmodel import Session, select, func
from sqlalchemy import and_
from fastapi import HTTPException
import uuid
import math
from datetime import datetime

from src.project.project_model import Project, ProjectPipelineRun
from src.project.project_schema import (
    ProjectCreate,
    ProjectUpdate,
    ProjectResponse,
    ProjectResponseWithDatasets,
    ProjectListResponse,
    ProjectDetailResponse,
    PipelineRunSummary
)
from src.data_v2.data_v2_model import PipelineRun
from src.data_v2.data_v2_service import DataV2Service
from src.user.user_model import User
from src.utils.datetime import get_gmt8_now
import logging

logger = logging.getLogger(__name__)


class ProjectService:
    """Service for managing annotation projects"""
    
    def __init__(self, session: Session, current_user: User):
        self.session = session
        self.current_user = current_user
    
    def create_project(self, project_data: ProjectCreate) -> ProjectResponse:
        """Create a new annotation project"""
        try:
            # Create new project
            project = Project(
                name=project_data.name,
                description=project_data.description,
                status=project_data.status,
                start_at=project_data.start_at,
                end_at=project_data.end_at,
                created_by=self.current_user.id,
                updated_by=self.current_user.id
            )
            
            self.session.add(project)
            self.session.commit()
            self.session.refresh(project)
            
            # Return response with dataset count (0 for new project)
            return ProjectResponse(
                id=project.id,
                name=project.name,
                description=project.description,
                status=project.status,
                start_at=project.start_at,
                end_at=project.end_at,
                created_at=project.created_at,
                created_by=project.created_by,
                updated_at=project.updated_at,
                updated_by=project.updated_by,
                dataset_count=0
            )
            
        except Exception as e:
            self.session.rollback()
            logger.error(f"Error creating annotation project: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to create project: {str(e)}")
    
    def get_projects(self, page: int = 1, page_size: int = 20, status: Optional[str] = None, search: Optional[str] = None, include_datasets: bool = False) -> ProjectListResponse:
        """Get paginated list of annotation projects"""
        try:
            # Build base query
            query = select(Project)
            conditions = []
            
            # Add status filter
            if status:
                conditions.append(Project.status == status)
            
            # Add search filter
            if search:
                search_term = f"%{search}%"
                conditions.append(
                    Project.name.like(search_term)
                )
            
            if conditions:
                query = query.where(and_(*conditions))
            
            # Get total count
            count_query = select(func.count()).select_from(query.subquery())
            total = self.session.execute(count_query).scalar()
            
            # Calculate pagination
            total_pages = math.ceil(total / page_size) if total > 0 else 0
            offset = (page - 1) * page_size
            
            # Apply pagination and ordering
            query = query.order_by(Project.created_at.desc()).offset(offset).limit(page_size)
            
            # Execute query
            results = self.session.execute(query).scalars().all()
            
            # Build response with dataset counts and optionally datasets
            projects = []
            for project in results:
                # Count associated datasets through association table
                dataset_count = self.session.execute(
                    select(func.count(ProjectPipelineRun.pipeline_run_id))
                    .where(ProjectPipelineRun.project_id == project.id)
                ).scalar() or 0
                
                # Optionally fetch datasets if requested
                datasets = None
                if include_datasets:
                    # Get associated datasets through association table
                    datasets_query = (
                        select(PipelineRun)
                        .join(ProjectPipelineRun, ProjectPipelineRun.pipeline_run_id == PipelineRun.id)
                        .where(ProjectPipelineRun.project_id == project.id)
                        .order_by(PipelineRun.created_at.desc())
                    )
                    dataset_results = self.session.execute(datasets_query).scalars().all()
                    
                    # Build dataset summaries with status
                    data_service = DataV2Service(self.session, self.current_user)
                    datasets = [
                        PipelineRunSummary(
                            id=dataset.id,
                            run_id=dataset.run_id,
                            run_name=dataset.run_name,
                            modality=dataset.modality,
                            status=data_service.get_pipeline_run_status(dataset),
                            created_at=dataset.created_at
                        )
                        for dataset in dataset_results
                    ]
                
                projects.append(ProjectResponseWithDatasets(
                    id=project.id,
                    name=project.name,
                    description=project.description,
                    status=project.status,
                    start_at=project.start_at,
                    end_at=project.end_at,
                    created_at=project.created_at,
                    created_by=project.created_by,
                    updated_at=project.updated_at,
                    updated_by=project.updated_by,
                    dataset_count=dataset_count,
                    datasets=datasets
                ))
            
            return ProjectListResponse(
                projects=projects,
                total=total,
                page=page,
                page_size=page_size,
                total_pages=total_pages
            )
            
        except Exception as e:
            logger.error(f"Error getting annotation projects: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to get projects: {str(e)}")
    
    def get_project(self, project_id: uuid.UUID) -> ProjectDetailResponse:
        """Get detailed information about a specific annotation project"""
        try:
            # Get project
            project = self.session.get(Project, project_id)
            if not project:
                raise HTTPException(status_code=404, detail="Project not found")
            
            # Get associated datasets through association table
            datasets_query = (
                select(PipelineRun)
                .join(ProjectPipelineRun, ProjectPipelineRun.pipeline_run_id == PipelineRun.id)
                .where(ProjectPipelineRun.project_id == project_id)
            )
            datasets = self.session.execute(datasets_query).scalars().all()
            
            # Build dataset summaries with status
            data_service = DataV2Service(self.session, self.current_user)
            dataset_summaries = [
                PipelineRunSummary(
                    id=dataset.id,
                    run_id=dataset.run_id,
                    run_name=dataset.run_name,
                    modality=dataset.modality,
                    status=data_service.get_pipeline_run_status(dataset),
                    created_at=dataset.created_at
                )
                for dataset in datasets
            ]
            
            return ProjectDetailResponse(
                id=project.id,
                name=project.name,
                description=project.description,
                status=project.status,
                start_at=project.start_at,
                end_at=project.end_at,
                created_at=project.created_at,
                created_by=project.created_by,
                updated_at=project.updated_at,
                updated_by=project.updated_by,
                dataset_count=len(dataset_summaries),
                datasets=dataset_summaries
            )
            
        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error getting annotation project {project_id}: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to get project: {str(e)}")
    
    def update_project(self, project_id: uuid.UUID, project_data: ProjectUpdate) -> ProjectResponse:
        """Update an annotation project"""
        try:
            # Get existing project
            project = self.session.get(Project, project_id)
            if not project:
                raise HTTPException(status_code=404, detail="Project not found")
            
            # Update fields if provided
            if project_data.name is not None:
                project.name = project_data.name
            if project_data.description is not None:
                project.description = project_data.description
            if project_data.status is not None:
                project.status = project_data.status
            if project_data.start_at is not None:
                project.start_at = project_data.start_at
            if project_data.end_at is not None:
                project.end_at = project_data.end_at
            
            # Update audit fields
            project.updated_by = self.current_user.id
            project.updated_at = get_gmt8_now()
            
            self.session.commit()
            self.session.refresh(project)
            
            # Get dataset count through association table
            dataset_count = self.session.execute(
                select(func.count(ProjectPipelineRun.pipeline_run_id))
                .where(ProjectPipelineRun.project_id == project.id)
            ).scalar() or 0
            
            return ProjectResponse(
                id=project.id,
                name=project.name,
                description=project.description,
                status=project.status,
                start_at=project.start_at,
                end_at=project.end_at,
                created_at=project.created_at,
                created_by=project.created_by,
                updated_at=project.updated_at,
                updated_by=project.updated_by,
                dataset_count=dataset_count
            )
            
        except HTTPException:
            raise
        except Exception as e:
            self.session.rollback()
            logger.error(f"Error updating annotation project {project_id}: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to update project: {str(e)}")
    
    def delete_project(self, project_id: uuid.UUID, force: bool = False) -> bool:
        """Delete an annotation project"""
        try:
            # Get project
            project = self.session.get(Project, project_id)
            if not project:
                raise HTTPException(status_code=404, detail="Project not found")
            
            # Get associated pipeline run IDs
            associated_pipeline_runs = self.session.execute(
                select(ProjectPipelineRun.pipeline_run_id)
                .where(ProjectPipelineRun.project_id == project.id)
            ).scalars().all()
            
            # If not forcing, check if project has associated datasets
            if force and associated_pipeline_runs:
                # If forcing, delete the associated PipelineRun records
                for pipeline_run_id in associated_pipeline_runs:
                    pipeline_run = self.session.get(PipelineRun, pipeline_run_id)
                    if pipeline_run:
                        self.session.delete(pipeline_run)
                        logger.info(f"Deleting PipelineRun {pipeline_run_id} associated with project {project_id}")
                
            
            # Delete project (cascade will handle associated project_pipeline_run records)
            self.session.delete(project)
            self.session.commit()
            
            return True
            
        except HTTPException:
            raise
        except Exception as e:
            self.session.rollback()
            logger.error(f"Error deleting annotation project {project_id}: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to delete project: {str(e)}")
    
    def add_datasets_to_project(self, project_id: uuid.UUID, pipeline_run_ids: List[uuid.UUID]) -> ProjectDetailResponse:
        """Add datasets to an annotation project"""
        try:
            # Verify project exists
            project = self.session.get(Project, project_id)
            if not project:
                raise HTTPException(status_code=404, detail="Project not found")
            
            # Verify all pipeline runs exist and are not already assigned to another project
            for run_id in pipeline_run_ids:
                pipeline_run = self.session.get(PipelineRun, run_id)
                if not pipeline_run:
                    raise HTTPException(status_code=404, detail=f"Dataset {run_id} not found")
                
                # Check if already assigned to another project
                existing_association = self.session.execute(
                    select(ProjectPipelineRun)
                    .where(ProjectPipelineRun.pipeline_run_id == run_id)
                ).scalar_one_or_none()
                
                if existing_association is not None:
                    raise HTTPException(
                        status_code=400, 
                        detail=f"Dataset {run_id} is already assigned to another project"
                    )
            
            # Add datasets to project through association table
            for run_id in pipeline_run_ids:
                association = ProjectPipelineRun(
                    project_id=project_id,
                    pipeline_run_id=run_id,
                    created_by=self.current_user.id
                )
                self.session.add(association)
            
            # Update project timestamp
            project.updated_by = self.current_user.id
            project.updated_at = get_gmt8_now()
            
            self.session.commit()
            
            # Return updated project details
            return self.get_project(project_id)
            
        except HTTPException:
            raise
        except Exception as e:
            self.session.rollback()
            logger.error(f"Error adding datasets to project {project_id}: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to add datasets: {str(e)}")
    
    def remove_datasets_from_project(self, project_id: uuid.UUID, pipeline_run_ids: List[uuid.UUID]) -> ProjectDetailResponse:
        """Remove datasets from an annotation project"""
        try:
            # Verify project exists
            project = self.session.get(Project, project_id)
            if not project:
                raise HTTPException(status_code=404, detail="Project not found")
            
            # Remove datasets from project through association table
            for run_id in pipeline_run_ids:
                association = self.session.execute(
                    select(ProjectPipelineRun)
                    .where(
                        ProjectPipelineRun.project_id == project_id,
                        ProjectPipelineRun.pipeline_run_id == run_id
                    )
                ).scalar_one_or_none()
                
                if association:
                    self.session.delete(association)
            
            self.session.commit()
            
            # Return updated project details
            return self.get_project(project_id)
            
        except HTTPException:
            raise
        except Exception as e:
            self.session.rollback()
            logger.error(f"Error removing datasets from project {project_id}: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to remove datasets: {str(e)}")
        
    def remove_datasets_from_all_projects(self, pipeline_run_ids: List[uuid.UUID]) -> int:
        """
        Remove datasets (pipeline_runs) from all projects they are associated with.
        
        Args:
            pipeline_run_ids: List of pipeline_run_ids to remove from all projects
            
        Returns:
            int: Number of associations removed
        """
        try:
            # Query all associations for the given pipeline_run_ids
            associations = self.session.exec(
                select(ProjectPipelineRun).where(
                    ProjectPipelineRun.pipeline_run_id.in_(pipeline_run_ids)
                )
            ).all()
            
            removed_count = len(associations)

            # Delete all found associations
            for association in associations:
                self.session.delete(association)
            
            self.session.commit()
            
            logger.info(f"Removed {removed_count} dataset associations from projects")
            return removed_count
            
        except Exception as e:
            self.session.rollback()
            logger.error(f"Error removing datasets from all projects: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to remove datasets from projects: {str(e)}")