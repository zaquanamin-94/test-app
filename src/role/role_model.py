# This is the role_model module for the package

import uuid
from datetime import datetime
from typing import Optional, List, TYPE_CHECKING
from sqlmodel import SQLModel, Field, Relationship
from pydantic import BaseModel
from src.user_role.user_role_model import UserRole
from src.role_permission.role_permission_model import RolePermission
from src.permission.permission_model import PermissionRead
from src.utils.datetime import get_gmt8_now

if TYPE_CHECKING:
    from src.user.user_model import User
    from src.permission.permission_model import Permission

class RoleBase(SQLModel):
    name: str = Field(..., min_length=2, max_length=100)

class Role(RoleBase, table=True):
    __tablename__ = 'role'
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    created_at: datetime = Field(default_factory=get_gmt8_now)
    updated_at: datetime = Field(default_factory=get_gmt8_now)
    users: List["User"] = Relationship(back_populates="roles", link_model=UserRole)
    permissions: List["Permission"] = Relationship(back_populates="roles", link_model=RolePermission)

class RoleRead(BaseModel):
    id: uuid.UUID
    name: str
    created_at: datetime
    updated_at: datetime

    class Config:
        orm_mode = True

class RoleCreate(BaseModel):
    name: str

    class Config:
        orm_mode = True

class RoleWithPermissionsRead(BaseModel):
    id: uuid.UUID
    name: str
    created_at: datetime
    updated_at: datetime
    permissions: List[PermissionRead]

    class Config:
        orm_mode = True