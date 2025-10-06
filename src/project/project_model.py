# This is the project_model module for the package

from typing import Optional
from sqlmodel import SQLModel, Field
from datetime import datetime
import uuid
from src.utils.datetime import get_gmt8_now


class ProjectPipelineRun(SQLModel, table=True):
    """
    Association table linking annotation projects to pipeline runs.
    This allows many-to-many relationship if needed in the future.
    """
    __tablename__ = "project_pipeline_run"
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    project_id: uuid.UUID = Field()
    pipeline_run_id: uuid.UUID = Field()
    
    # Audit fields
    created_at: datetime = Field(default_factory=get_gmt8_now)
    created_by: uuid.UUID = Field(description="User who added the dataset to the project")


class Project(SQLModel, table=True):
    """
    Annotation project model that groups multiple pipeline runs (datasets) together.
    
    An annotation project represents a collection of related datasets that are being
    annotated together as part of a larger annotation initiative.
    """
    __tablename__ = "project"
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str = Field(max_length=255, description="Name of the annotation project")
    description: Optional[str] = Field(default=None, max_length=1000, description="Description of the annotation project")
    status: str = Field(default="active", max_length=50, description="Status: 'active' or 'inactive'")
    start_at: Optional[datetime] = Field(default=None, description="Project start date and time")
    end_at: Optional[datetime] = Field(default=None, description="Project end date and time")
    
    # Audit fields
    created_at: datetime = Field(default_factory=get_gmt8_now)
    created_by: uuid.UUID = Field(description="User who created the project")
    updated_at: datetime = Field(default_factory=get_gmt8_now)
    updated_by: uuid.UUID = Field(description="User who last updated the project")
    
    # Note: Relationship to pipeline runs is managed through ProjectPipelineRun association table
    # No direct relationship defined to avoid foreign key dependencies