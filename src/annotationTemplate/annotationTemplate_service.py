# This is the annotationTemplate_service module for the package

from typing import List, Optional
from sqlalchemy.orm import Session
from . import annotationTemplate_model as model
from . import annotationTemplate_schema as schema
import uuid
import copy

def create_template(db: Session, template: schema.AnnotationTemplateCreate) -> model.AnnotationTemplate:
    db_template = model.AnnotationTemplate(
        name=template.name,
        fields=[field.dict() for field in template.fields],
        description=template.description,
        modality=template.modality,
        is_default=template.is_default,
        created_by=template.created_by,
        updated_by=template.updated_by
    )
    db.add(db_template)
    db.commit()
    db.refresh(db_template)
    return db_template

def get_template(db: Session, template_id: str) -> Optional[model.AnnotationTemplate]:
    # Ensure template_id is a UUID
    if isinstance(template_id, str):
        template_id = uuid.UUID(template_id)
    return db.query(model.AnnotationTemplate).filter(model.AnnotationTemplate.id == template_id).first()

def get_default_template_by_modality(db: Session, modality: str) -> model.AnnotationTemplate:
    return db.query(model.AnnotationTemplate).filter(
        model.AnnotationTemplate.modality == modality,
        model.AnnotationTemplate.is_default == 1
    ).first()

def get_templates(
    db: Session, 
    include_inactive: bool = False,
    modality: Optional[str] = None
) -> List[model.AnnotationTemplate]:
    query = db.query(model.AnnotationTemplate)
    if not include_inactive:
        query = query.filter(model.AnnotationTemplate.is_active == True)
    if modality is not None:
        query = query.filter(model.AnnotationTemplate.modality == modality)
    return query.all()

def update_template(
    db: Session, 
    template_id: str, 
    template_update: schema.AnnotationTemplateUpdate
) -> Optional[model.AnnotationTemplate]:
    db_template = get_template(db, template_id)
    if not db_template:
        return None

    update_data = template_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_template, field, value)

    db.commit()
    db.refresh(db_template)
    return db_template

def delete_template(db: Session, template_id: str) -> bool:
    db_template = get_template(db, template_id)
    if not db_template:
        return False
    
    # Instead of deleting, mark as inactive
    db_template.is_active = False
    db.commit()
    return True

def get_template_by_pipeline_run(
    db: Session, 
    pipeline_run_id: str
) -> Optional[model.AnnotationTemplate]:
    pipeline_run = db.query(model.PipelineRun).filter(
        model.PipelineRun.id == pipeline_run_id
    ).first()
    return pipeline_run.annotation_template if pipeline_run else None

def duplicate_template(db: Session, template_id: str, created_by: str, updated_by: str) -> Optional[model.AnnotationTemplate]:
    orig = get_template(db, template_id)
    if not orig:
        return None
    # Deep copy fields and assign new UUIDs to each field
    new_fields = []
    for field in orig.fields:
        new_field = copy.deepcopy(field)
        if 'id' not in new_field or not new_field['id']:
            new_field['id'] = new_field['label'].lower().replace(' ', '_')
        new_fields.append(new_field)
    new_template = model.AnnotationTemplate(
        name=f"{orig.name} (Copy)",
        fields=new_fields,
        description=orig.description,
        modality=orig.modality,
        is_default=False,
        is_active=True,
        created_by=uuid.UUID(created_by),
        updated_by=uuid.UUID(updated_by)
    )
    db.add(new_template)
    db.commit()
    db.refresh(new_template)
    return new_template