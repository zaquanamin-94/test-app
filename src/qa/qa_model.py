# This is the qa_model module for the package
from sqlmodel import SQLModel, Field
from datetime import datetime
import uuid

class PipelineRunQA(SQLModel, table=True):
    __tablename__ = "pipeline_run_qa"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    assigned_at: datetime
    pipeline_run_id: uuid.UUID
    user_id: uuid.UUID
    assigned_reviews: int = 0