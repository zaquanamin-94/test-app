# This is the data_v2_model module for the package

from typing import Any, Dict, Optional, List
from sqlmodel import SQLModel, Field
from sqlalchemy import JSON
from datetime import datetime, date

import uuid
from src.utils.datetime import get_gmt8_now

class PipelineRunData(SQLModel, table=True):
    __tablename__ = "pipeline_run_data"
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    pipeline_run_id: uuid.UUID = Field(foreign_key="pipeline_run.id")
    data_fields: Dict[str, Any] | None = Field(default=None, sa_type=JSON)
    template_fields: Dict[str, Any] | None = Field(default=None, sa_type=JSON)
    assignee: uuid.UUID | None = Field(default=None)
    reviewer: uuid.UUID | None = Field(default=None)
    status: str | None = Field(default=None, max_length=50)
    deleted: int = Field(default=0)  # 0 = active, 1 = deleted (soft delete)
    created_at: datetime = Field(default_factory=get_gmt8_now)
    created_by: uuid.UUID
    updated_at: datetime = Field(default_factory=get_gmt8_now)
    updated_by: uuid.UUID


class PipelineRunDataHistory(SQLModel, table=True):
    __tablename__ = "pipeline_run_data_history"
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    pipeline_run_data_id: uuid.UUID = Field(foreign_key="pipeline_run_data.id")
    pipeline_run_id: uuid.UUID = Field(foreign_key="pipeline_run.id")
    data_fields: Dict[str, Any] | None = Field(default=None, sa_type=JSON)
    template_fields: Dict[str, Any] | None = Field(default=None, sa_type=JSON)
    assignee: uuid.UUID | None = Field(default=None)
    reviewer: uuid.UUID | None = Field(default=None)
    status: str | None = Field(default=None, max_length=50)
    created_at: datetime = Field(default_factory=get_gmt8_now)
    created_by: uuid.UUID
    updated_at: datetime = Field(default_factory=get_gmt8_now)
    updated_by: uuid.UUID
    created_by: uuid.UUID


class PipelineRun(SQLModel, table=True):
    __tablename__ = "pipeline_run"
    id: Optional[uuid.UUID] = Field(default_factory=uuid.uuid4, primary_key=True)
    run_id: str
    run_name: str
    modality: str
    data_type: str = "sft"
    template_id: Optional[uuid.UUID] = None
    download_link: str
    start_at: Optional[datetime] = None
    end_at: Optional[datetime] = None
    closed_at: Optional[datetime] = None
    created_by: str
    created_at: datetime
    updated_by: str
    updated_at: datetime
