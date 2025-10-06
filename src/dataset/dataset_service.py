# This is the dataset_service module for the package
from typing import List, Dict, Optional
from fastapi import HTTPException
from sqlmodel import Session, select, update
import newrelic.agent
import json
from pathlib import Path
from datetime import datetime, timezone, date
from src.config import Config
from .dataset_model import (
    PipelineRun,
    STATUS_OPTIONS
)
from .dataset_schema import BatchData
from src.deltalake.deltalake_service import DeltalakeService
import uuid
from src.annotator.annotator_model import PipelineRunAnnotator, PipelineRunAnnotatorUpdates
from src.qa.qa_model import PipelineRunQA
from src.package.package_model import Package
from src.user.user_model import User

# Get the absolute path to the data directory
DATA_DIR = Path(__file__).parent / "data"

def save_batch(batch_data: BatchData):
    # Ensure data directory exists
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    
    # Use run_id as the file name
    file_name = batch_data.run_id
    if not file_name.startswith("batch_"):
        file_name = f"batch_{file_name}"
        
    with open(DATA_DIR / f"{file_name}.json", "w") as f:
        f.write(batch_data.json(indent=2))

@newrelic.agent.function_trace()
def get_all_batches(session: Session, user_id: Optional[uuid.UUID] = None, run_id: Optional[str] = None) -> List[dict]:
    """
    DEPRECATED: This function has been moved to data_v2_service.py
    Please use DataV2Service.get_all_batches() instead.
    
    Get all dataset batches from pipeline_run table, optionally filtered by user_id via pipeline_run_annotator join and/or run_id
    """
    import warnings
    warnings.warn(
        "get_all_batches in dataset_service.py is deprecated. "
        "Please use DataV2Service.get_all_batches() from data_v2_service.py instead.",
        DeprecationWarning,
        stacklevel=2
    )
    if user_id:
        newrelic.agent.add_custom_attribute('filtered_by_user', True)
    if run_id:
        newrelic.agent.add_custom_attribute('filtered_by_run_id', True)
        
    from src.user.user_service import UserService
    user_service = UserService(session)
    try:
        if user_id:
            # Join pipeline_run with pipeline_run_annotator and filter by user_id
            query = (
                select(PipelineRun)
                .join(PipelineRunAnnotator, PipelineRun.id == PipelineRunAnnotator.pipeline_run_id)
                .where(PipelineRunAnnotator.user_id == user_id)
                .where(PipelineRun.status != 0) # show only if annotation has started
            )
            if run_id:
                query = query.where(PipelineRun.run_id == run_id)
            query = query.order_by(PipelineRun.created_at.desc())
        else:
            query = select(PipelineRun)
            if run_id:
                query = query.where(PipelineRun.run_id == run_id)
            query = query.order_by(PipelineRun.created_at.desc())
        results = session.exec(query).all()
        if not results:
            return []
        mapped_results = []
        for row in results:
            try:
                row_id = str(row.id) if row.id else None
                if row_id and not row_id.endswith('u'):  # Skip invalid UUIDs
                    # Transform created_by and updated_by to username if possible
                    def resolve_username(user_val):
                        try:
                            user_uuid = uuid.UUID(str(user_val))
                            user = user_service.get_user(user_uuid)
                            return user.username if user else str(user_val)
                        except Exception:
                            return str(user_val)
                    mapped_row = {
                        "id": row_id,
                        "run_id": row.run_id,
                        "run_name": row.run_name,
                        "modality": row.modality,
                        "template_id": str(row.template_id) if row.template_id else None,
                        "download_link": row.download_link,
                        "created_by": resolve_username(row.created_by),
                        "created_at": row.created_at.isoformat() if row.created_at else None,
                        "updated_by": resolve_username(row.updated_by),
                        "updated_at": row.updated_at.isoformat() if row.updated_at else None
                    }
                    mapped_results.append(mapped_row)
            except Exception as e:
                print(f"Error mapping row {row}: {str(e)}")
                continue
        return mapped_results
    except Exception as e:
        print(f"Error querying pipeline_run: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Error retrieving batches: {str(e)}"
        )

def update_batch_name(session: Session, batch_id: uuid.UUID, run_name: str) -> dict:
    """Update the name of a batch in the pipeline_run table"""
    try:
        query = select(PipelineRun).where(PipelineRun.id == batch_id)
        pipeline_run = session.exec(query).first()
        if not pipeline_run:
            raise HTTPException(status_code=404, detail=f"Pipeline run with id {batch_id} not found")
        pipeline_run.run_name = run_name
        pipeline_run.updated_at = datetime.now(timezone.utc)
        session.add(pipeline_run)
        session.commit()
        session.refresh(pipeline_run)
        return {
            "id": str(pipeline_run.id),
            "run_id": pipeline_run.run_id,
            "run_name": pipeline_run.run_name,
            "updated_at": pipeline_run.updated_at.isoformat()
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"DEBUG: Error during update_run_name: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Error updating batch name: {str(e)}"
        )

def create_test_data(session: Session) -> Dict:
    """Create test data in pipeline_run table"""
    try:
        # Create a test record
        test_record = PipelineRun(
            run_id="test-run-001",
            run_name="Test Run 1",
            modality="text",
            template_id=None,
            download_link="https://example.com/test-batch-001.zip",
            created_by="test-user",
            created_at=datetime.now(timezone.utc),
            updated_by="test-user",
            updated_at=datetime.now(timezone.utc)
        )
        
        # Add to session and commit
        session.add(test_record)
        session.commit()
        session.refresh(test_record)
        
        return {"message": "Test data created successfully", "record": test_record}
    except Exception as e:
        session.rollback()
        print(f"Error creating test data: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Error creating test data: {str(e)}"
        )

def update_batch_template(session: Session, current_user: User, batch_id: uuid.UUID, template_id: str | None) -> dict:
    query = select(PipelineRun).where(PipelineRun.id == batch_id)
    pipeline_run = session.exec(query).first()
    if not pipeline_run:
        raise HTTPException(status_code=404, detail=f"Pipeline run with id {batch_id} not found")
    pipeline_run.template_id = uuid.UUID(template_id) if template_id else None
    pipeline_run.updated_at = datetime.now(timezone.utc)
    session.add(pipeline_run)
    session.commit()
    session.refresh(pipeline_run)

    service = DeltalakeService(session=session, current_user=current_user)
    service.updateTemplate(pipeline_run.run_id, template_id)

    return {
        "id": str(pipeline_run.id),
        "run_id": pipeline_run.run_id,
        "template_id": str(pipeline_run.template_id) if pipeline_run.template_id else None,
        "updated_at": pipeline_run.updated_at.isoformat()
    }

@newrelic.agent.function_trace()
def get_run_id_by_pipeline_uuid(session: Session, batch_id: uuid.UUID) -> str:
    """Get the run_id of a batch from the pipeline_run table by its UUID"""
    newrelic.agent.add_custom_attribute('batch_id', str(batch_id))
    try:
        query = select(PipelineRun).where(PipelineRun.id == batch_id)
        pipeline_run = session.exec(query).first()
        if not pipeline_run:
            raise HTTPException(status_code=404, detail=f"Pipeline run with id {batch_id} not found")
        return pipeline_run.run_id
    except HTTPException:
        raise
    except Exception as e:
        print(f"DEBUG: Error during get_run_id_by_batch_id: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Error retrieving run_id for batch: {str(e)}"
        )

def update_pipeline_status(session: Session, pipeline_uuid: uuid.UUID, status: int) -> dict:
    """Update the status of a pipeline_run"""
    try:
        query = select(PipelineRun).where(PipelineRun.id == pipeline_uuid)
        pipeline_run = session.exec(query).first()
        if not pipeline_run:
            raise HTTPException(status_code=404, detail=f"Pipeline run with id {pipeline_uuid} not found")
        pipeline_run.status = status
        pipeline_run.updated_at = datetime.now(timezone.utc)
        session.add(pipeline_run)
        session.commit()
        session.refresh(pipeline_run)
        return {
            "id": str(pipeline_run.id),
            "status": pipeline_run.status,
            "updated_at": pipeline_run.updated_at.isoformat()
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"DEBUG: Error during update_pipeline_status: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Error updating pipeline status: {str(e)}"
        )

def delete_batch(session: Session, current_user: User, batch_id: uuid.UUID) -> bool:
    """Delete a batch and all related data."""
    try:
        # Delete related annotators
        annotators = session.exec(
            select(PipelineRunAnnotator).where(PipelineRunAnnotator.pipeline_run_id == batch_id)
        ).all()
        for annotator in annotators:
            session.delete(annotator)
        # Delete related annotator updates
        annotator_updates = session.exec(
            select(PipelineRunAnnotatorUpdates).where(PipelineRunAnnotatorUpdates.pipeline_run_id == batch_id)
        ).all()
        for update in annotator_updates:
            session.delete(update)
        # Delete related QA assignments
        qas = session.exec(
            select(PipelineRunQA).where(PipelineRunQA.pipeline_run_id == batch_id)
        ).all()
        for qa in qas:
            session.delete(qa)
        # Delete related packages
        packages = session.exec(
            select(Package).where(Package.pipeline_uuid == batch_id)
        ).all()
        for package in packages:
            session.delete(package)
        # Delete the batch itself
        batch = session.exec(select(PipelineRun).where(PipelineRun.id == batch_id)).first()
        if not batch:
            return False
        session.delete(batch)
        session.commit()
        # Delete Deltalake data
        try:
            service = DeltalakeService(session=session, current_user=current_user)
            service.delete_batch_data(batch.run_id)
        except Exception as e:
            print(f"Warning: Failed to delete Deltalake data for run_id {batch.run_id}: {e}")
        return True
    except Exception as e:
        session.rollback()
        print(f"Error deleting batch: {e}")
        return False