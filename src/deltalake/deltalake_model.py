from typing import Optional, Dict, Union, List
from pydantic import BaseModel
class DeltaReadRequest(BaseModel):
    filters: Optional[Dict[str, str]] = None

class updatePayload(BaseModel):
    id: str
    type: str
    label: str
    options: Optional[Union[List[str], None]] = None
    defaultValue: Optional[Union[str, bool]] = None
    isUpdated: Optional[bool] = True

class filterPayload(BaseModel):
    search: Optional[str] = None
    status: Optional[List[str]] = None
    assignee: Optional[List[str]] = None

class assignPayload(BaseModel):
    annotators: Dict[str, int] = None
    run_id: str = None

class randomQAPayload(BaseModel):
    run_id: str = None
    qa: Dict[str, int] = None

class userStat(BaseModel):
    run_id: str = None
    user_uuid: Optional[str] = None