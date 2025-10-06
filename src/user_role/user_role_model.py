import uuid
from sqlmodel import SQLModel, Field

# UserRole is a join table for the many-to-many relationship between User and Role.
# The foreign keys ensure that each user_id and role_id correspond to existing users and roles,
# maintaining referential integrity in the database.
class UserRole(SQLModel, table=True):
    __tablename__ = 'user_role'
    # A unique ID for each role assignment, can be used as a surrogate key.
    # The primary key is the composite of user_id and role_id.
    id: uuid.UUID = Field(default_factory=uuid.uuid4, unique=True, nullable=False)
    user_id: uuid.UUID = Field(foreign_key="user.id", primary_key=True)
    role_id: uuid.UUID = Field(foreign_key="role.id", primary_key=True) 