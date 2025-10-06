# This is the annotationTemplate_route module for the package
from fastapi import APIRouter, Depends, Body, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from src.utils.db import get_session
from . import annotationTemplate_schema as schema
from . import annotationTemplate_service as service

v1_router = APIRouter(prefix="/annotation-templates", tags=["annotation-templates"])

# Generic CRUD routes
@v1_router.get("")
def get_all(
    modality: Optional[str] = Query(None, description="Filter by modality"),
    include_inactive: bool = Query(False, description="Include inactive templates"),
    session: Session = Depends(get_session)
):
    return service.get_templates(db=session, modality=modality, include_inactive=include_inactive)

@v1_router.get("/{id}")
def get_by_id(id: str, session: Session = Depends(get_session)):
    template = service.get_template(db=session, template_id=id)
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    return template

@v1_router.post("")
def create(
    template: schema.AnnotationTemplateCreate = Body(...),
    session: Session = Depends(get_session)
):
    return service.create_template(db=session, template=template)

@v1_router.put("/{id}")
def update(
    id: str,
    template_update: schema.AnnotationTemplateUpdate = Body(...),
    session: Session = Depends(get_session)
):
    template = service.update_template(db=session, template_id=id, template_update=template_update)
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    return template

@v1_router.delete("/{id}")
def delete(id: str, session: Session = Depends(get_session)):
    success = service.delete_template(db=session, template_id=id)
    if not success:
        raise HTTPException(status_code=404, detail="Template not found")
    return {"message": "Template deleted successfully"}

@v1_router.post("/{id}/duplicate")
def duplicate(
    id: str,
    body: dict = Body(...),
    session: Session = Depends(get_session)
):
    created_by = body.get('created_by')
    updated_by = body.get('updated_by')
    if not created_by or not updated_by:
        raise HTTPException(status_code=400, detail="created_by and updated_by are required")
    template = service.duplicate_template(db=session, template_id=id, created_by=created_by, updated_by=updated_by)
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    return template

