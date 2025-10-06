# This is the qa_schema module for the package

from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import Dict

class PipelineRunQASchema(BaseModel):
    id: UUID
    assigned_at: datetime
    pipeline_run_id: UUID
    user_id: UUID
    assigned_reviews: int

    class Config:
        orm_mode = True

class PipelineRunQACreateSchema(BaseModel):
    qa_assignments: Dict[UUID, int]  # {qa_id: assigned_reviews}
    pipeline_run_id: UUID
    assigned_at: datetime