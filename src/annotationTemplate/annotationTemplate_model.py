# This is the annotationTemplate_model module for the package

from sqlmodel import SQLModel, Field
from sqlalchemy import JSON, ForeignKey
from datetime import datetime
from typing import Optional, List
import uuid
from .annotationTemplate_schema import AnnotationTemplateField
from src.utils.datetime import get_gmt8_now

class AnnotationTemplate(SQLModel, table=True):
    __tablename__ = "annotation_template"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str
    fields: List[AnnotationTemplateField] = Field(sa_type=JSON)
    description: Optional[str] = None
    is_active: bool = Field(default=True)
    created_at: datetime = Field(default_factory=get_gmt8_now)
    updated_at: datetime = Field(default_factory=get_gmt8_now)
    created_by: uuid.UUID = Field(foreign_key="user.id")
    updated_by: uuid.UUID = Field(foreign_key="user.id")
    modality: Optional[str] = Field(default=None, nullable=True)
    is_default: bool = Field(default=False)