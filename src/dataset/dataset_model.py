# This is the dataset_model module for the package
from datetime import datetime, date
from typing import List, Optional
from pydantic import BaseModel
from sqlmodel import SQLModel, Field
import uuid
from src.config import Config

STATUS_OPTIONS = Config.DATASET_STATUSES

class BatchNameUpdate(BaseModel):
    run_name: str