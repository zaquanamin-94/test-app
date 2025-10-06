# This is the role_route module for the package# This is the role_route module for the package
from fastapi import APIRouter, Depends, Body, HTTPException
from sqlmodel import Session, select
from src.utils.db import get_session
from src.role.role_schema import RoleRead, RoleCreate, RoleWithPermissionsRead
from src.role.role_service import (
    get_all_roles,
    get_role_by_id,
    create_role,
    update_role,
    delete_role,
)
from src.role.role_model import Role
from src.permission.permission_model import PermissionRead, Permission
import uuid
from typing import List

v1_router = APIRouter(prefix="/role", tags=["Role"])

@v1_router.get("", response_model=list[RoleRead])
def get_all(session: Session = Depends(get_session)):
    return get_all_roles(session)

@v1_router.get("/{id}", response_model=RoleWithPermissionsRead)
def get_by_id(id: str, session: Session = Depends(get_session)):
    try:
        uuid_id = uuid.UUID(id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid UUID format")
    role = session.exec(select(Role).where(Role.id == uuid_id)).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    # Convert ORM Permission objects to PermissionRead
    permissions = [PermissionRead.model_validate(p, from_attributes=True) for p in role.permissions]
    return RoleWithPermissionsRead(
        id=role.id,
        name=role.name,
        created_at=role.created_at,
        updated_at=role.updated_at,
        permissions=permissions
    )

@v1_router.post("", response_model=RoleRead)
def create(
    role: RoleCreate = Body(...),
    session: Session = Depends(get_session)
):
    return create_role(role, session)

@v1_router.put("/{id}", response_model=RoleRead)
def update(
    id: str,
    role: RoleCreate = Body(...),
    session: Session = Depends(get_session)
):
    updated = update_role(id, role, session)
    if not updated:
        raise HTTPException(status_code=404, detail="Role not found")
    return updated

@v1_router.delete("/{id}")
def delete(id: str, session: Session = Depends(get_session)):
    success = delete_role(id, session)
    if not success:
        raise HTTPException(status_code=404, detail="Role not found")
    return {"success": True}

@v1_router.put("/{id}/permissions")
def update_role_permissions(
    id: str,
    permission_ids: List[str] = Body(...),
    session: Session = Depends(get_session)
):
    try:
        uuid_id = uuid.UUID(id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid UUID format")
    role = session.get(Role, uuid_id)
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    # Remove all current permissions
    role.permissions.clear()
    # Add new permissions
    for perm_id in permission_ids:
        perm = session.get(Permission, uuid.UUID(perm_id))
        if perm:
            role.permissions.append(perm)
    session.add(role)
    session.commit()
    session.refresh(role)
    return {"success": True, "permissions": [str(p.id) for p in role.permissions]}

