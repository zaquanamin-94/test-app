from datetime import datetime
from sqlmodel import SQLModel, Field, Relationship
from typing import Optional, List
import uuid

class Taxonomy(SQLModel, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str
    description: Optional[str] = None
    modality: str = Field(default="text")
    created_by: str
    created_at: datetime
    updated_by: str
    updated_at: datetime

class TaxonomyCategory(SQLModel, table=True):
    __tablename__ = "taxonomy_category"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    taxonomy_id: uuid.UUID
    parent_id: Optional[uuid.UUID] = None
    name: str
    description: Optional[str] = None
    prompt: Optional[str] = None
    weightage: Optional[float] = None
    created_by: str
    created_at: datetime
    updated_by: str
    updated_at: datetime