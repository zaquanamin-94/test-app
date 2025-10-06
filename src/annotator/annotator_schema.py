# This is the annotator_schema module for the package

from pydantic import BaseModel
from uuid import UUID
from datetime import datetime
from typing import List

class PipelineRunAnnotatorSchema(BaseModel):
    id: UUID
    assigned_at: datetime
    pipeline_run_id: UUID
    user_id: UUID
    assigned_questions: int

    class Config:
        orm_mode = True

class PipelineRunAnnotatorCreateSchema(BaseModel):
    annotator_assignments: dict  # {annotator_id: assigned_questions}
    pipeline_run_id: UUID
    assigned_at: datetime