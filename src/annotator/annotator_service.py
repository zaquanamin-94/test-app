# This is the annotator_service module for the package

from sqlalchemy.orm import Session
from sqlmodel import select
from .annotator_model import PipelineRunAnnotator
from .annotator_schema import PipelineRunAnnotatorCreateSchema
from src.user.user_model import User
import uuid
from typing import List
from src.dataset.dataset_service import update_pipeline_run_completion_date

def save_pipeline_annotator(
    db: Session,
    annotator_assignments: dict,
    pipeline_run_id: uuid.UUID,
    assigned_at,
    refresh_count = False
):
    """Batch update annotators"""
    annotators = []
    for annotator_id, delta in annotator_assignments.items():
        if not isinstance(annotator_id, uuid.UUID):
            annotator_id_uuid = uuid.UUID(str(annotator_id))
        else:
            annotator_id_uuid = annotator_id

        # Try to find existing record
        existing = db.query(PipelineRunAnnotator).filter_by(
            pipeline_run_id=pipeline_run_id,
            user_id=annotator_id_uuid
        ).first()

        if existing:
            if refresh_count:
                existing.assigned_questions = delta
            else:
                existing.assigned_questions += delta
            existing.assigned_at = assigned_at  # Optionally update assigned_at
            annotator = existing
        else:
            annotator = PipelineRunAnnotator(
                assigned_at=assigned_at,
                pipeline_run_id=pipeline_run_id,
                user_id=annotator_id_uuid,
                assigned_questions=delta
            )
            db.add(annotator)
        annotators.append(annotator)
    db.commit()
    for annotator in annotators:
        db.refresh(annotator)

    return annotators

def get_pipeline_annotators(db: Session, pipeline_run_id: uuid.UUID):
    print(f"[TRACE] get_pipeline_annotators called with pipeline_run_id={pipeline_run_id}")
    statement = select(User, PipelineRunAnnotator.assigned_questions).join(PipelineRunAnnotator, User.id == PipelineRunAnnotator.user_id).where(PipelineRunAnnotator.pipeline_run_id == pipeline_run_id)
    results = db.exec(statement).all()
    print(f"[TRACE] Query results: {results}")
    annotators = []
    for user, assigned_questions in results:
        annotators.append({
            'id': str(user.id),
            'username': user.username,
            'name': user.name,
            'email': user.email,
            'assigned_questions': assigned_questions
        })
    print(f"[TRACE] Returning annotators: {annotators}")
    return annotators