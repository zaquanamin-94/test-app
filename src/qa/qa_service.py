# This is the qa_service module for the package
from sqlalchemy.orm import Session
from sqlmodel import select
from .qa_model import PipelineRunQA
from src.user.user_model import User
import uuid

def save_pipeline_qa(
    db: Session,
    qa_assignments: dict,
    pipeline_run_id: uuid.UUID,
    assigned_at
):
    qas = []
    for qa_id, assigned_reviews in qa_assignments.items():
        if not isinstance(qa_id, uuid.UUID):
            qa_id_uuid = uuid.UUID(str(qa_id))
        else:
            qa_id_uuid = qa_id
        qa = PipelineRunQA(
            assigned_at=assigned_at,
            pipeline_run_id=pipeline_run_id,
            user_id=qa_id_uuid,
            assigned_reviews=assigned_reviews
        )
        db.add(qa)
        qas.append(qa)
    db.commit()
    for qa in qas:
        db.refresh(qa)
    return qas

def get_pipeline_qas(db: Session, pipeline_run_id: uuid.UUID):
    statement = select(User, PipelineRunQA.assigned_reviews).join(PipelineRunQA, User.id == PipelineRunQA.user_id).where(PipelineRunQA.pipeline_run_id == pipeline_run_id)
    results = db.exec(statement).all()
    qas = []
    for user, assigned_reviews in results:
        qas.append({
            'id': str(user.id),
            'username': user.username,
            'name': user.name,
            'email': user.email,
            'assigned_reviews': assigned_reviews
        })
    return qas