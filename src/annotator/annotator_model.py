# This is the annotator_model module for the package

from typing import Any, Dict
from sqlmodel import SQLModel, Field
from sqlalchemy import JSON, UniqueConstraint
from datetime import datetime
import uuid
from src.utils.datetime import get_gmt8_now

class PipelineRunAnnotator(SQLModel, table=True):
    __tablename__ = "pipeline_run_annotator"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    assigned_at: datetime
    pipeline_run_id: uuid.UUID
    user_id: uuid.UUID
    assigned_questions: int = 0

class PipelineRunAnnotatorUpdates(SQLModel, table=True):
    __tablename__ = "pipeline_run_annotator_updates"
    __table_args__ = (
        UniqueConstraint('pipeline_run_id', 'internal_uuid', 'merge_status', name='uq_pipeline_run_internal_uuid_merge_status'),
    )
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    pipeline_run_id: uuid.UUID = Field(index=True)
    internal_uuid: uuid.UUID = Field(index=True)
    payload: Dict[str, Any] = Field(sa_type=JSON)
    merge_status: str = Field(default="pending")
    updated_at: datetime = Field(default_factory=get_gmt8_now)
    updated_by: uuid.UUID