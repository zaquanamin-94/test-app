# This is the permission_service module for the package
from sqlmodel import Session, select
from src.permission.permission_model import Permission, PermissionRead, PermissionCreate
import uuid
from typing import List, Optional


def get_all_permissions(session: Session) -> List[PermissionRead]:
    permissions = session.exec(select(Permission)).all()
    return [PermissionRead.model_validate(p, from_attributes=True) for p in permissions]


def get_permission_by_id(id: str, session: Session) -> Optional[PermissionRead]:
    try:
        uuid_id = uuid.UUID(id)
    except ValueError:
        return None
    permission = session.get(Permission, uuid_id)
    if permission:
        return PermissionRead.model_validate(permission, from_attributes=True)
    return None

def get_permission_by_name(name: str, session: Session) -> Optional[PermissionRead]:
    try:
        permission = session.exec(select(Permission).where(Permission.name == name)).first()
        if permission:
            return PermissionRead.model_validate(permission, from_attributes=True)
        return None
    except ValueError:
        return None


def create_permission(permission_data: PermissionCreate, session: Session) -> PermissionRead:
    permission = Permission(**permission_data.dict())
    session.add(permission)
    session.commit()
    session.refresh(permission)
    return PermissionRead.model_validate(permission, from_attributes=True)


def update_permission(id: str, permission_data: PermissionCreate, session: Session) -> Optional[PermissionRead]:
    try:
        uuid_id = uuid.UUID(id)
    except ValueError:
        return None
    permission = session.get(Permission, uuid_id)
    if not permission:
        return None
    for field, value in permission_data.dict().items():
        setattr(permission, field, value)
    session.add(permission)
    session.commit()
    session.refresh(permission)
    return PermissionRead.model_validate(permission, from_attributes=True)


def delete_permission(id: str, session: Session) -> bool:
    try:
        uuid_id = uuid.UUID(id)
    except ValueError:
        return False
    permission = session.get(Permission, uuid_id)
    if not permission:
        return False
    session.delete(permission)
    session.commit()
    return True