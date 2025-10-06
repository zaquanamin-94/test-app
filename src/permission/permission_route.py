# This is the permission_route module for the package# This is the permission_route module for the package
from fastapi import APIRouter, Depends, Body, HTTPException
from sqlmodel import Session
from src.utils.db import get_session
from src.permission.permission_model import Permission
import sqlalchemy as sa
from src.permission.permission_schema import PermissionRead, PermissionCreate
from src.permission.permission_service import (
    get_all_permissions,
    get_permission_by_id,
    create_permission,
    update_permission,
    delete_permission,
)

v1_router = APIRouter(prefix="/permission", tags=["Permission"])

@v1_router.get("", response_model=list[PermissionRead])
def get_all(session: Session = Depends(get_session)):
    return get_all_permissions(session)

@v1_router.get("/{id}", response_model=PermissionRead)
def get_by_id(id: str, session: Session = Depends(get_session)):
    permission = get_permission_by_id(id, session)
    if not permission:
        raise HTTPException(status_code=404, detail="Permission not found")
    return permission

@v1_router.post("", response_model=PermissionRead)
def create(
    permission: PermissionCreate = Body(...),
    session: Session = Depends(get_session)
):
    return create_permission(permission, session)

@v1_router.put("/{id}", response_model=PermissionRead)
def update(
    id: str,
    permission: PermissionCreate = Body(...),
    session: Session = Depends(get_session)
):
    updated = update_permission(id, permission, session)
    if not updated:
        raise HTTPException(status_code=404, detail="Permission not found")
    return updated

@v1_router.delete("/{id}")
def delete(id: str, session: Session = Depends(get_session)):
    success = delete_permission(id, session)
    if not success:
        raise HTTPException(status_code=404, detail="Permission not found")
    return {"success": True}

