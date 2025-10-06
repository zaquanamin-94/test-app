import uuid
from sqlmodel import SQLModel, Field

# RolePermission is a join table for the many-to-many relationship between Role and Permission.
class RolePermission(SQLModel, table=True):
    __tablename__ = 'role_permission'
    id: uuid.UUID = Field(default_factory=uuid.uuid4, unique=True, nullable=False)
    role_id: uuid.UUID = Field(foreign_key="role.id", primary_key=True)
    permission_id: uuid.UUID = Field(foreign_key="permission.id", primary_key=True) 