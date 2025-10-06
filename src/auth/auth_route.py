from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlmodel import Session, select
from src.utils.db import get_session
from src.user.user_model import User
from src.user.user_schema import UserModel
from src.utils.security import verify_password, create_access_token, ACCESS_TOKEN_EXPIRE_MINUTES
from src.utils.security import get_current_user

v1_router = APIRouter(prefix="/auth", tags=["Auth"])
public_v1_router = APIRouter(prefix="/auth", tags=["Auth"])

# Authenticate user by username and password
def authenticate_user(session: Session, username: str, password: str):
    statement = select(User).where(User.username == username)
    user = session.exec(statement).first()
    if not user:
        return False
    if not verify_password(password, user.hashed_password):
        return False
    return user

@public_v1_router.post("/token")
def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), session: Session = Depends(get_session)):
    user = authenticate_user(session, form_data.username, form_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated. Please contact an administrator.",
        )
    access_token = create_access_token(
        data={"sub": user.username}
    )
    return {"access_token": access_token, "token_type": "bearer"}

@public_v1_router.get("/me", response_model=UserModel)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user
