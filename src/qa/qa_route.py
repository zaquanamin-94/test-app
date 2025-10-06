# This is the qa_route module for the package# This is the qa_route module for the package
from fastapi import APIRouter, Depends, Body
from sqlmodel import Session
from src.utils.db import get_session
from uuid import UUID
from .qa_schema import PipelineRunQACreateSchema
from .qa_service import save_pipeline_qa, get_pipeline_qas

v1_router = APIRouter(prefix="/qa", tags=["Qa"])

@v1_router.get("")
def get_all(session: Session = Depends(get_session)):
    return None
