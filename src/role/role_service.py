# This is the role_service module for the package

from sqlmodel import Session, select
from src.role.role_model import Role, RoleRead, RoleCreate
import uuid
from typing import List, Optional


def get_all_roles(session: Session) -> List[RoleRead]:
    roles = session.exec(select(Role)).all()
    return [RoleRead.model_validate(r, from_attributes=True) for r in roles]


def get_role_by_id(id: str, session: Session) -> Optional[RoleRead]:
    try:
        uuid_id = uuid.UUID(id)
    except ValueError:
        return None
    role = session.get(Role, uuid_id)
    if role:
        return RoleRead.model_validate(role, from_attributes=True)
    return None

def get_role_by_name(name: str, session: Session) -> Optional[RoleRead]:
    try:
        role = session.exec(select(Role).where(Role.name == name)).first()
        if role:
            return RoleRead.model_validate(role, from_attributes=True)
        return None
    except ValueError:
        return None

def create_role(role_data: RoleCreate, session: Session) -> RoleRead:
    role = Role(**role_data.dict())
    session.add(role)
    session.commit()
    session.refresh(role)
    return RoleRead.model_validate(role, from_attributes=True)


def update_role(id: str, role_data: RoleCreate, session: Session) -> Optional[RoleRead]:
    try:
        uuid_id = uuid.UUID(id)
    except ValueError:
        return None
    role = session.get(Role, uuid_id)
    if not role:
        return None
    for field, value in role_data.dict().items():
        setattr(role, field, value)
    session.add(role)
    session.commit()
    session.refresh(role)
    return RoleRead.model_validate(role, from_attributes=True)


def delete_role(id: str, session: Session) -> bool:
    try:
        uuid_id = uuid.UUID(id)
    except ValueError:
        return False
    role = session.get(Role, uuid_id)
    if not role:
        return False
    session.delete(role)
    session.commit()
    return True