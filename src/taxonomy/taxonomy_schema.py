# This is the taxonomies_schema module for the package
from pydantic import BaseModel, Field
from datetime import datetime
from typing import List, Optional
from uuid import UUID

class TaxonomyCombination(BaseModel):
    filename: str
    filepath: str
    download_url: Optional[str] = None
    uploaded_at: str
    type: str

class Taxonomy(BaseModel):
    id: UUID
    name: str
    description: Optional[str] = None
    modality: str
    created_by: str
    created_at: datetime
    updated_by: str
    updated_at: datetime

    class Config:
        orm_mode = True

class TaxonomyCreate(BaseModel):
    name: str
    description: Optional[str] = None
    modality: str = Field(default="text")
    created_by: str

class TaxonomyUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    modality: Optional[str] = None
    updated_by: str


class TaxonomyCategory(BaseModel):
    id: UUID
    taxonomy_id: UUID
    parent_id: Optional[UUID] = None
    name: str
    description: Optional[str] = None
    prompt: Optional[str] = None
    weightage: Optional[float] = None
    created_by: str
    created_at: datetime
    updated_by: str
    updated_at: datetime

    class Config:
        orm_mode = True

class TaxonomyCategoryCreate(BaseModel):
    taxonomy_id: UUID
    parent_id: Optional[UUID] = None
    name: str
    description: Optional[str] = None
    prompt: Optional[str] = None
    weightage: Optional[float] = None
    created_by: str

class TaxonomyCategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    prompt: Optional[str] = None
    weightage: Optional[float] = None
    updated_by: str
