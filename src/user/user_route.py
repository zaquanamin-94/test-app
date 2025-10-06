from fastapi import APIRouter, HTTPException, Depends, Query, Body, UploadFile, File
from typing import List, Optional
from sqlmodel import Session
from src.utils.db import get_session
from src.user.user_service import UserService
from src.user.user_model import UserCreate
from src.user.user_model import User, UserCreate
from src.utils.security import get_current_user
from src.user.user_schema import UserModel, UserRoleUpdate, UserUpdateSchema, UserCreateSchema, BulkUploadResult
from uuid import UUID
from src.role.role_model import RoleRead
from sqlalchemy.exc import IntegrityError


v1_router = APIRouter(prefix="/users", tags=["User"])

@v1_router.get("", response_model=List[UserModel])
def get_users(
    include: Optional[List[str]] = Query(None, alias="include"),
    session: Session = Depends(get_session)
):
    # Check if 'preferences' should be included
    include_preferences = 'preferences' in (include or [])
    service = UserService(session)
    users = service.get_users(include_preferences=include_preferences)
    return users

@v1_router.get("/count", response_model=int)
def get_user_count(session: Session = Depends(get_session)):
    service = UserService(session)
    count = service.get_user_count()
    return count

@v1_router.get("/{id}", response_model=UserModel)
def get_user(id: str, session: Session = Depends(get_session)):
    try:
        # Attempt to convert the incoming string ID to a UUID
        uuid_id = UUID(id)
    except ValueError:
        # If conversion fails, raise an HTTP exception indicating a bad request
        raise HTTPException(status_code=400, detail="Invalid UUID format")

    service = UserService(session)
    user = service.get_user(uuid_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user

@v1_router.get("/check-username/{username}")
def check_username_availability(username: str, session: Session = Depends(get_session)):
    """Check if a username is available for registration"""
    service = UserService(session)
    existing_user = service.get_user_by_username_case_insensitive(username)
    return {"available": existing_user is None}

@v1_router.post("")
def create_user(new_user: UserCreateSchema, session: Session = Depends(get_session)):
    service = UserService(session)
    try:
        return service.create_user(new_user)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except IntegrityError as ie:
        # Handle database-level unique constraint violations
        if "username" in str(ie).lower():
            raise HTTPException(status_code=400, detail="Username already exists")
        raise HTTPException(status_code=400, detail="Database constraint violation")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred: {str(e)}")

@v1_router.post("/bulk-upload", response_model=BulkUploadResult)
async def bulk_upload_users(
    file: UploadFile = File(...),
    session: Session = Depends(get_session)
):
    """
    Bulk upload users from a CSV file.
    
    Expected CSV format:
    name,username,email,password,roles
    John Doe,johndoe,john@example.com,password123,"Annotator,Validator"
    
    The endpoint will:
    - Skip users with existing usernames
    - Create users with the specified roles
    - Return detailed results of the operation
    """
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="File must be a CSV file")
    
    try:
        # Read the CSV content
        csv_content = await file.read()
        csv_content_str = csv_content.decode('utf-8')
        
        service = UserService(session)
        result = service.bulk_create_users_from_csv(csv_content_str)
        
        return BulkUploadResult(
            success_count=result['success_count'],
            update_count=result['update_count'],
            fail_count=result['fail_count'],
            created_users=result['created_users'],
            updated_users=result['updated_users'],
            failed_users=result['failed_users']
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing CSV file: {str(e)}")

@v1_router.patch("/{user_id}", response_model=UserModel)
def update_user(user_id: UUID, user_update: UserUpdateSchema, session: Session = Depends(get_session)):
    service = UserService(session)
    user = service.update_user(user_id, user_update)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

@v1_router.delete("/{user_id}", response_model=User)
def delete_user(user_id: UUID, session: Session = Depends(get_session)):
    service = UserService(session)
    try:
        user = service.delete_user(user_id)
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        return user
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception:
        raise HTTPException(status_code=500, detail="An unexpected error occurred while deleting the user.")

@v1_router.post("/dowload")
def download_file(
    url: str = Body(..., embed=True),
    session: Session = Depends(get_session),
    current_user = Depends(get_current_user)
):
    service = UserService(session)
    return service.download(url, current_user.id)

@v1_router.patch("/{user_id}/roles", response_model=UserModel)
def update_user_roles(
    user_id: UUID,
    role_update: UserRoleUpdate,
    session: Session = Depends(get_session)
):
    service = UserService(session)
    user = service.update_user_roles(user_id, role_update.role_ids)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user
