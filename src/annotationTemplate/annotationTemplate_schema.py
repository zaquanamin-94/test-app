# This is the annotationTemplate_schema module for the package

from pydantic import BaseModel, Field, validator
from typing import List, Optional, Literal, Union
from datetime import datetime
import uuid
from src.utils.datetime import get_gmt8_now

class AnnotationTemplateField(BaseModel):
    id: str = Field(..., min_length=1, description="Unique identifier for the field")
    label: str = Field(..., min_length=1, description="Display label for the field")
    type: Literal["text", "checkbox", "select"] = Field(..., description="Type of the field")
    options: Optional[List[str]] = Field(None, description="Options for select type fields")
    defaultValue: Optional[Union[str, bool]] = Field(None, description="Default value for the field")

    @validator('options')
    def validate_options(cls, v, values):
        if values.get('type') == 'select' and (not v or len(v) == 0):
            raise ValueError('Select type fields must have at least one option')
        return v

    @validator('defaultValue')
    def validate_default_value(cls, v, values):
        if v is not None:
            field_type = values.get('type')
            if field_type == 'checkbox' and not isinstance(v, bool):
                raise ValueError('Checkbox fields must have a boolean default value')
            elif field_type == 'select' and v not in (values.get('options') or []):
                raise ValueError('Default value must be one of the options for select fields')
        return v

    class Config:
        json_encoders = {
            uuid.UUID: str
        }

class AnnotationTemplate(BaseModel):
    id: uuid.UUID = Field(..., description="Unique identifier for the template")
    name: str = Field(..., min_length=1, description="Name of the template")
    fields: List[AnnotationTemplateField] = Field(..., min_items=1, description="List of fields in the template")
    description: Optional[str] = Field(None, description="Description of the template")
    is_active: bool = Field(default=True, description="Whether the template is active")
    modality: Optional[str] = Field(None, description="Modality of the template")
    is_default: bool = Field(default=False, description="Whether this template is the default")
    created_at: datetime = Field(default_factory=get_gmt8_now)
    updated_at: datetime = Field(default_factory=get_gmt8_now)
    created_by: uuid.UUID = Field(..., description="User ID who created the template")
    updated_by: uuid.UUID = Field(..., description="User ID who last updated the template")

    class Config:
        from_attributes = True

class AnnotationTemplateCreate(BaseModel):
    name: str = Field(..., min_length=1, description="Name of the template")
    fields: List[AnnotationTemplateField] = Field(..., min_items=1, description="List of fields in the template")
    description: Optional[str] = Field(None, description="Description of the template")
    modality: Optional[str] = Field(None, description="Modality of the template")
    is_default: bool = Field(default=False, description="Whether this template is the default")
    created_by: uuid.UUID = Field(..., description="User ID who created the template")
    updated_by: uuid.UUID = Field(..., description="User ID who last updated the template")

class AnnotationTemplateUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, description="Name of the template")
    fields: Optional[List[AnnotationTemplateField]] = Field(None, min_items=1, description="List of fields in the template")
    description: Optional[str] = Field(None, description="Description of the template")
    is_active: Optional[bool] = Field(None, description="Whether the template is active")
    modality: Optional[str] = Field(None, description="Modality of the template")
    is_default: Optional[bool] = Field(None, description="Whether this template is the default")
    updated_by: uuid.UUID = Field(..., description="User ID who last updated the template")