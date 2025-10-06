# This is the dataset_schema module for the package

from typing import List, Optional, Any, Union
from pydantic import BaseModel, Extra
from datetime import datetime
from src.config import Config

STATUS_OPTIONS = Config.DATASET_STATUSES

class BatchDatumText(BaseModel):
    uuid: str
    sft_round: str
    task: str
    domain: str
    question: str
    answer: str
    reason: str
    metadata: str
    ann_status: str
    data_status: str
    is_drop: int
    is_annotated: int
    is_valid: int
    internal_uuid: str
    class Config:
        extra = Extra.allow

class BatchDatumAudio(BaseModel):
    uuid: str
    domain: str
    audio_url: str
    transcript: str
    internal_uuid: str
    class Config:
        extra = Extra.allow

class BatchDatumVisual(BaseModel):
    uuid: str
    image: str
    text: str
    year_level: str
    subject: str
    language: str
    internal_uuid: str
    class Config:
        extra = Extra.allow

class BatchData(BaseModel):
    page: int
    page_size: int
    total_rows: int
    total_pages: int
    data: List[Union[BatchDatumText, BatchDatumAudio, BatchDatumVisual]]

class BulkAssigneeUpdatePayload(BaseModel):
    question_ids: List[str]
    assignee: str