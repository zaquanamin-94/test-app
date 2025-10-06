from typing import Optional, List, Dict, Any, Literal
from pydantic import BaseModel, root_validator, validator
from uuid import UUID
from datetime import datetime


class PipelineDataItemV2(BaseModel):
    """Individual data item from pipeline_run_data with required base fields and extra fields allowed"""
    
    # Base fields from PipelineRunData database table
    id: str
    pipeline_run_id: str
    assignee: Optional[str] = None
    reviewer: Optional[str] = None
    status: Optional[str] = None
    created_at: str  # String representation of datetime
    updated_at: str  # String representation of datetime
    updated_by: str
    
    # Common fields that may come from flattened data_fields or template_fields JSON
    # These are optional since they depend on the actual data structure
    
    @root_validator(pre=True)
    def transform_fields(cls, values: Dict[str, Any]) -> Dict[str, Any]:
        # Transform datetime fields to ensure they are strings (for database columns)
        for field in ['created_at', 'updated_at']:
            if field in values and values[field] is not None:
                values[field] = str(values[field])
        
        # Transform UUID fields to strings (for database columns)
        for field in ['id', 'pipeline_run_id', 'assignee', 'updated_by']:
            if field in values and values[field] is not None:
                values[field] = str(values[field])
        
        return values

    # Allow extra fields to maintain compatibility with frontend
    class Config:
        extra = "allow"


class PipelineDataResponseV2(BaseModel):
    """Response model for get_pipeline_data endpoint in data_v2"""
    
    page: int
    page_size: int
    total_rows: int
    total_pages: int
    template_id: Optional[str] = None
    data: List[PipelineDataItemV2]


class PipelineStatsResponseV2(BaseModel):
    """Response model for pipeline statistics endpoint in data_v2"""
    
    total: int
    assigned: int
    unassigned: int
    unassigned_ready_for_qa: int
    in_progress: int
    annotation_complete: int
    ready_for_qa: int
    qa_approve: int
    rework: int
    not_started: int



class BulkUpdateRequest(BaseModel):
    """Request model for bulk updating multiple fields for multiple records"""
    
    new_assignee: Optional[str] = None
    new_reviewer: Optional[str] = None
    new_status: Optional[str] = None
    questions: List[str]  # List of record IDs (pipeline_run_data.id)


class AnnotateDataRequestV2(BaseModel):
    """Request model for annotating data in data_v2"""
    
    question_id: str  # The record ID (pipeline_run_data.id)
    annotated_data: Dict[str, Any]  # All template fields


class AnnotateDataResponseV2(BaseModel):
    """Response model for annotate data endpoint in data_v2"""
    
    success: bool
    message: str
    update_id: Optional[str] = None


class AnnotatorAssignmentsRequest(BaseModel):
    """Request model for allocating annotators to pipeline run"""
    
    annotator_assignments: Dict[str, int]  # user_uuid: number of questions to assign


class PipelineRenameRequest(BaseModel):
    """Request model for renaming a pipeline run"""
    
    run_name: str

class PipelineRunDataHistoryItem(BaseModel):
    """Individual history item for pipeline_run_data"""
    
    id: str
    pipeline_run_id: str
    internal_uuid: str  # This is pipeline_run_data_id
    edit_log: str  # JSON string of template_fields
    updated_at: str
    updated_by: str
    
    @root_validator(pre=True)
    def transform_fields(cls, values: Dict[str, Any]) -> Dict[str, Any]:
        # Transform datetime fields to ensure they are strings
        if 'updated_at' in values and values['updated_at'] is not None:
            values['updated_at'] = str(values['updated_at'])
        
        # Transform UUID fields to strings
        for field in ['id', 'pipeline_run_id', 'internal_uuid', 'updated_by']:
            if field in values and values[field] is not None:
                values[field] = str(values[field])
        
        return values
class PipelineTemplateUpdateRequest(BaseModel):
    """Request model for updating a pipeline run template"""
    
    template_id: Optional[str] = None


class PipelineRunQAAssignmentRequest(BaseModel):
    """Request model for assigning QA reviewers to pipeline run data"""
    
    qa_assignments: Dict[str, int]


class PipelineRunQAAssignmentResponse(BaseModel):
    """Response model for QA assignment endpoint"""
    
    success: bool
    message: str
    updated_records: int


class BulkDeleteRequest(BaseModel):
    """Request model for bulk deleting multiple questions"""
    
    question_ids: List[str]  # List of record IDs (pipeline_run_data.id) to delete


class BulkDeleteResponse(BaseModel):
    """Response model for bulk delete operation"""
    
    success: bool
    message: str
    deleted_count: int


class PipelineStatusUpdateRequest(BaseModel):
    """Request model for updating pipeline run status fields"""
    
    start_at: Optional[datetime] = None
    end_at: Optional[datetime] = None
    close_at: Optional[datetime] = None
    template_id: Optional[str] = None
    
    @validator('start_at', 'end_at', 'close_at', pre=True)
    def validate_datetime(cls, v):
        if v is None:
            return v
        if isinstance(v, str):
            try:
                return datetime.fromisoformat(v)
            except ValueError:
                raise ValueError(f"Invalid datetime format: {v}")
        return v


class PipelineStatusUpdateResponse(BaseModel):
    """Response model for pipeline status update"""
    
    success: bool
    message: str
    updated_fields: Dict[str, Optional[str]]


class PipelineDetailsResponse(BaseModel):
    """Response model for getting pipeline run details"""
    
    id: str
    run_id: str
    run_name: str
    modality: str
    data_type: str
    template_id: Optional[str] = None
    template: Optional[Dict[str, Any]] = None
    download_link: str
    status: str
    start_at: Optional[str] = None
    end_at: Optional[str] = None
    closed_at: Optional[str] = None
    created_by: str
    created_at: str
    updated_by: str
    updated_at: str
    total_records: int
    stats: Optional[PipelineStatsResponseV2] = None
    
    @root_validator(pre=True)
    def transform_fields(cls, values: Dict[str, Any]) -> Dict[str, Any]:
        # Transform datetime fields to strings
        for field in ['start_at', 'end_at', 'closed_at', 'created_at', 'updated_at']:
            if field in values and values[field] is not None:
                values[field] = str(values[field])
        
        # Transform UUID fields to strings
        for field in ['id', 'template_id']:
            if field in values and values[field] is not None:
                values[field] = str(values[field])
        
        return values
