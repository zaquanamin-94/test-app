# This is the project_schema module for the package

from typing import Optional, List, TYPE_CHECKING
from pydantic import BaseModel, Field
from datetime import datetime
import uuid

if TYPE_CHECKING:
    pass


class ProjectCreate(BaseModel):
    """Schema for creating a new annotation project"""
    name: str = Field(max_length=255, description="Name of the annotation project")
    description: Optional[str] = Field(default=None, max_length=1000, description="Description of the annotation project")
    status: str = Field(default="active", pattern="^(active|inactive|closed)$", description="Status: 'active' or 'inactive' or 'closed'")
    start_at: Optional[datetime] = Field(default=None, description="Project start date and time")
    end_at: Optional[datetime] = Field(default=None, description="Project end date and time")


class ProjectUpdate(BaseModel):
    """Schema for updating an existing annotation project"""
    name: Optional[str] = Field(default=None, max_length=255, description="Name of the annotation project")
    description: Optional[str] = Field(default=None, max_length=1000, description="Description of the annotation project")
    status: Optional[str] = Field(default=None, pattern="^(active|inactive|closed)$", description="Status: 'active' or 'inactive' or 'closed'")
    start_at: Optional[datetime] = Field(default=None, description="Project start date and time")
    end_at: Optional[datetime] = Field(default=None, description="Project end date and time")


class ProjectResponse(BaseModel):
    """Schema for annotation project response"""
    id: uuid.UUID
    name: str
    description: Optional[str]
    status: str
    start_at: Optional[datetime]
    end_at: Optional[datetime]
    created_at: datetime
    created_by: uuid.UUID
    updated_at: datetime
    updated_by: uuid.UUID
    dataset_count: int = Field(description="Number of datasets in this project")
    
    class Config:
        from_attributes = True


class ProjectResponseWithDatasets(ProjectResponse):
    """Schema for annotation project response with optional datasets"""
    datasets: Optional[List["PipelineRunSummary"]] = Field(default=None, description="Datasets in this project (only included when requested)")
    
    class Config:
        from_attributes = True


class ProjectListResponse(BaseModel):
    """Schema for listing annotation projects"""
    projects: List[ProjectResponseWithDatasets]
    total: int
    page: int
    page_size: int
    total_pages: int


class PipelineRunSummary(BaseModel):
    """Summary of a pipeline run for project details"""
    id: uuid.UUID
    run_id: str
    run_name: str
    modality: str
    status: str
    created_at: datetime
    
    class Config:
        from_attributes = True


class ProjectDetailResponse(ProjectResponse):
    """Detailed schema for annotation project with associated datasets"""
    datasets: List[PipelineRunSummary] = Field(description="Datasets in this project")


class AddDatasetToProjectRequest(BaseModel):
    """Schema for adding datasets to a project"""
    pipeline_run_ids: List[uuid.UUID] = Field(description="List of pipeline run IDs to add to the project")


class RemoveDatasetFromProjectRequest(BaseModel):
    """Schema for removing datasets from a project"""
    pipeline_run_ids: List[uuid.UUID] = Field(description="List of pipeline run IDs to remove from the project")


# Resolve forward references
ProjectResponseWithDatasets.model_rebuild()