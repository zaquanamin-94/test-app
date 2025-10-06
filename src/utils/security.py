from datetime import datetime, timedelta
from typing import Optional

from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel
from src.user.user_model import User
from sqlmodel import Session, select
from sqlalchemy.orm import selectinload
from src.role.role_model import Role
from src.utils.db import get_session
import os


SECRET_KEY = os.getenv("SECRET_KEY", "shhh")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# OAuth2 scheme – token URL
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token")

# Token Data model


class TokenData(BaseModel):
    username: Optional[str] = None

# Utility functions for password hashing and verification


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

# Function to create a JWT token


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None, no_exp: bool = False) -> str:
    to_encode = data.copy()
    if not no_exp:
        if expires_delta:
            expire = datetime.utcnow() + expires_delta
        else:
            expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        to_encode.update({"exp": expire})
    # If no_exp is True, do not add "exp"
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


credentials_exception = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Could not validate credentials",
    headers={"WWW-Authenticate": "Bearer"},
)


def parse_from_token(token, key):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload.get(key)
    except JWTError:
        raise credentials_exception


def get_current_user(token: str = Depends(oauth2_scheme), session: Session = Depends(get_session)) -> User:
    username = parse_from_token(token, "sub")
    if username is None:
        raise credentials_exception
    token_data = TokenData(username=username)
    statement = select(User).options(
        selectinload(User.roles).selectinload(Role.permissions)
    ).where(User.username == token_data.username)
    user = session.exec(statement).first()
    if user is None:
        raise credentials_exception
    return user
