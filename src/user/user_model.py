from datetime import datetime, timezone
from sqlmodel import SQLModel, Field, Relationship
from typing import Optional, List, TYPE_CHECKING
import uuid
from src.user_role.user_role_model import UserRole

if TYPE_CHECKING:
    from src.role.role_model import Role

# Base User model
class UserBase(SQLModel):
    username: str = Field(..., min_length=2, max_length=100, unique=True, index=True)
    name: str = Field(..., min_length=2, max_length=100)  # `...` makes it required
    email: str = Field(..., index=True)  # Required
    age: Optional[int] = Field(default=None, gt=0)
    height: Optional[float] = Field(default=None, gt=0)
    weight: Optional[float] = Field(default=None, gt=0)
    active: Optional[bool] = Field(default=True, description="User is active (True) or deactivated (False)")

# UserCreate for input validation
class UserCreate(UserBase):
    password: str
    role_ids: Optional[List[uuid.UUID]] = None

# User model for database (includes ID & timestamps)
class User(UserBase, table=True):
    __tablename__ = 'user'
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    hashed_password: str
    # Establish the relatinoship between User and UserPreference
    preferences: List["UserPreference"] = Relationship(back_populates="user")
    roles: List["Role"] = Relationship(back_populates="users", link_model=UserRole)
    # Use string format for default_factory (ensures JSON serialization)
    date_created: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    date_modified: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserUpdate(SQLModel):
    name: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = None
    role_ids: Optional[List[uuid.UUID]] = None
    age: Optional[int] = None
    height: Optional[float] = None
    weight: Optional[float] = None
    active: Optional[bool] = True

class UserPreference(SQLModel, table=True):
    __tablename__ = 'user_preference'  # Explicitly specifying table name
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    # The foreign key ensures each preference is linked to an existing user, maintaining referential integrity.
    user_id: uuid.UUID = Field(foreign_key="user.id")
    preference_key: str = Field(..., max_length=100)
    preference_value: str = Field(..., max_length=255)
    user: "User" = Relationship(back_populates="preferences")
    date_created: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    date_modified: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
