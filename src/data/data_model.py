# This is the data_model module for the package

from typing import Any, Dict
from sqlmodel import SQLModel, Field
from sqlalchemy import JSON
from datetime import datetime
import uuid
from src.utils.datetime import get_gmt8_now

class PipelineRunAuditTrail(SQLModel, table=True):
    __tablename__ = "pipeline_run_audit_trail"
    
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    pipeline_run_id: uuid.UUID = Field(index=True)
    internal_uuid: uuid.UUID = Field(index=True)
    edit_log: Dict[str, Any] = Field(sa_type=JSON)
    created_at: datetime = Field(default_factory=get_gmt8_now)
    created_by: uuid.UUID