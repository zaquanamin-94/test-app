# This is the package_model module for the package
from sqlmodel import SQLModel, Field
from typing import Optional
import uuid
from datetime import datetime

class Package(SQLModel, table=True):
    __tablename__ = "package"
    id: Optional[uuid.UUID] = Field(default_factory=uuid.uuid4, primary_key=True)
    pipeline_uuid: uuid.UUID = Field(foreign_key="pipeline_run.id")
    filename: str
    created_by: str
    created_at: datetime
    notes: Optional[str] = None