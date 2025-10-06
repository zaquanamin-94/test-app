# This is the permission_model module for the package

import uuid
from datetime import datetime
from typing import Optional, List, TYPE_CHECKING
from sqlmodel import SQLModel, Field, Relationship
from pydantic import BaseModel
from src.role_permission.role_permission_model import RolePermission
from src.utils.datetime import get_gmt8_now

if TYPE_CHECKING:
    from src.role.role_model import Role

class PermissionBase(SQLModel):
    name: str = Field(..., min_length=2, max_length=150)
    description: Optional[str] = None

class Permission(PermissionBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime = Field(default_factory=get_gmt8_now)
    updated_at: datetime = Field(default_factory=get_gmt8_now)
    roles: List["Role"] = Relationship(back_populates="permissions", link_model=RolePermission)

class PermissionRead(BaseModel):
    id: uuid.UUID
    name: str
    description: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        orm_mode = True

class PermissionCreate(BaseModel):
    name: str
    description: Optional[str] = None