# This is the package_schema module for the package
from pydantic import BaseModel
import uuid
from typing import List, Optional

class PackageCreateSchema(BaseModel):
    filename: str
    created_by: str
    notes: str = None
    fields: Optional[List[str]] = None
    package_all: Optional[bool] = False