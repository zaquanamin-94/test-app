from pydantic import BaseModel, root_validator, EmailStr
from typing import List, Optional, Set
from uuid import UUID
from datetime import datetime
from src.role.role_model import RoleRead
from src.permission.permission_model import PermissionRead

class UserPreferenceModel(BaseModel):
    id: UUID
    user_id: UUID
    preference_key: str
    preference_value: str
    date_created: datetime
    date_modified: datetime

    class Config:
        orm_mode = True

class UserModel(BaseModel):
    id: UUID
    username: str
    name: str
    email: EmailStr
    age: Optional[int]
    height: Optional[float]
    weight: Optional[float]
    date_created: datetime
    date_modified: datetime
    preferences: List[UserPreferenceModel] = []
    roles: List[RoleRead] = []
    permissions: List[PermissionRead] = []
    active: bool

    class Config:
        orm_mode = True

    @root_validator(pre=True, allow_reuse=True)
    def compute_permissions(cls, values):
        """
        This validator computes the user's unique permissions from their roles.
        It must be passed an ORM object with `roles` and `role.permissions` preloaded.
        It constructs a dictionary representation to pass to the next stage of validation.
        """
        # If it's already a dict, just pass it through.
        if isinstance(values, dict):
            return values

        # `values` is the User ORM object from the database.
        roles = getattr(values, 'roles', [])
        
        unique_permissions = {}
        for role in roles:
            if hasattr(role, 'permissions'):
                for perm in role.permissions:
                    unique_permissions[perm.id] = perm
        
        # Convert roles to RoleRead models
        role_reads = []
        for role in roles:
            role_read = RoleRead(
                id=role.id,
                name=role.name,
                created_at=role.created_at,
                updated_at=role.updated_at
            )
            role_reads.append(role_read)
        
        # Convert permissions to PermissionRead models
        permission_reads = []
        for perm in unique_permissions.values():
            permission_read = PermissionRead(
                id=perm.id,
                name=perm.name,
                description=perm.description,
                created_at=perm.created_at,
                updated_at=perm.updated_at
            )
            permission_reads.append(permission_read)
        
        # Manually construct a dictionary from the ORM object's attributes.
        # This is safer than .dict() as we control exactly what goes in,
        # ensuring relationships are preserved before the next validation step.
        data = {
            'id': values.id,
            'username': values.username,
            'name': values.name,
            'email': values.email,
            'age': values.age,
            'height': values.height,
            'weight': values.weight,
            'date_created': values.date_created,
            'date_modified': values.date_modified,
            'preferences': getattr(values, 'preferences', []),
            'roles': role_reads,
            'permissions': permission_reads,
            'active': values.active
        }
        
        return data

class UserRoleUpdate(BaseModel):
    role_ids: List[UUID]

class UserUpdateSchema(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    role_ids: Optional[List[UUID]] = None
    age: Optional[int] = None
    height: Optional[float] = None
    weight: Optional[float] = None
    active: Optional[bool] = None

class UserCreateSchema(BaseModel):
    username: str
    name: str
    email: EmailStr
    password: str
    role_ids: Optional[List[UUID]] = None
    active: Optional[bool] = None

class BulkUploadResult(BaseModel):
    success_count: int
    update_count: int
    fail_count: int
    created_users: List[UserModel]
    updated_users: List[UserModel]
    failed_users: List[dict]  # List of failed users with error details
