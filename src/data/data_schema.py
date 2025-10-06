from typing import Optional, List, Dict, Any, Union
from pydantic import BaseModel, root_validator
from uuid import UUID
import pandas as pd


class PipelineDataItem(BaseModel):
    """Individual data item from pipeline with required base fields and extra fields allowed"""
    
    # Base fields
    internal_uuid: str
    internal_pipeline_id: str
    modality: str
    template_id: Optional[str] = None
    uuid: Optional[str] = None
    assignee: Optional[str] = None
    reviewer: Optional[str] = None
    status: Optional[str] = None
    run_id: Optional[str] = None
    data_type: Optional[str] = "sft"
    created_by: str
    created_at: str  # String representation of datetime
    updated_by: Optional[str] = None
    updated_at: str  # String representation of datetime
    
    @root_validator(pre=True)
    def transform_fields(cls, values: Dict[str, Any]) -> Dict[str, Any]:
        # Loop through all fields with 'dot_' prefix and create non-prefixed versions
        dot_fields = {k: v for k, v in values.items() if k.startswith('dot_')}
        for dot_key, dot_value in dot_fields.items():
            # Get the key without 'dot_' prefix
            key = dot_key[4:]  # Remove 'dot_' prefix
            
            # Handle null or empty values - set to None
            if dot_value is None or pd.isna(dot_value) or dot_value == "" or dot_value == "None":
                values[key] = None
            else:
                values[key] = dot_value
            
            # Remove the dot_ prefixed fields after transformation
            values.pop(dot_key, None)
        
        # Special transformations
        # Transform uuid - assign internal_uuid
        if 'internal_uuid' in values:
            values['uuid'] = values['internal_uuid']
        
        # Transform reviewer - assign None if empty or null (if not already handled by dot_ logic)
        if 'reviewer' in values:
            reviewer_value = values.get('reviewer')
            if reviewer_value is None or pd.isna(reviewer_value) or reviewer_value == "" or reviewer_value == "None":
                values['reviewer'] = None
        
        # Transform created_at and updated_at to ensure they are strings
        if 'created_at' in values and values['created_at'] is not None:
            values['created_at'] = str(values['created_at'])
        
        if 'updated_at' in values and values['updated_at'] is not None:
            values['updated_at'] = str(values['updated_at'])
        
        return values

    # Allow extra fields
    class Config:
        extra = "allow"


class PipelineDataResponse(BaseModel):
    """Response model for get_pipeline_data endpoint"""
    
    page: int
    page_size: int
    total_rows: int
    total_pages: int
    template_id: Optional[str] = None
    data: List[PipelineDataItem]


class AnnotateDataRequest(BaseModel):
    """Request model for annotating data"""
    
    pipeline_run_id: UUID
    internal_uuid: UUID
    updated_data: Dict[str, Any]
    updated_fields: Optional[List[str]] = None


class AnnotateDataResponse(BaseModel):
    """Response model for annotate data endpoint"""
    
    success: bool
    message: str
    update_id: Optional[UUID] = None


class SyncStatusResponse(BaseModel):
    """Response model for sync status endpoint"""
    
    merged_uuids: List[str]
    pending_uuids: List[str]
    error_uuids: List[str]
    total_merged: int
    total_pending: int
    total_errors: int


class PipelineStatsResponse(BaseModel):
    """Response model for pipeline statistics endpoint"""
    
    total: int
    in_progress: int
    annotation_complete: int
    ready_for_qa: int
    qa_approve: int
    rework: int
    unassigned: int
    not_started: int


class BulkAssigneeUpdatePayload(BaseModel):
    """Request model for bulk assignee update"""
    
    internal_uuids: List[str]
    assignee: str


class BulkAnnotateDataRequest(BaseModel):
    """Request model for bulk annotating data"""
    
    annotations: List[AnnotateDataRequest]


class AuditTrailEditEntry(BaseModel):
    """Schema for individual edit log entry in audit trail"""
    
    field: str
    value: Union[str, int, float, bool, None]