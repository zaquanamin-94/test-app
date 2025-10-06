from datetime import datetime, timezone
from sqlmodel import Session, select
from src.user.user_model import User, UserCreate, UserUpdate
from sqlalchemy.orm import selectinload
from src.utils.security import get_password_hash
from src.utils.file import FileManager
from src.role.role_model import Role
import uuid
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
import csv
import io
from typing import List, Dict, Any

class UserService:
    def __init__(self, session: Session):
        self.session = session
        self.file_manager = FileManager()

    def get_user(self, user_id: int) -> User:
        statement = select(User).options(selectinload(User.preferences), selectinload(User.roles)).where(User.id == user_id).distinct()
        return self.session.exec(statement).first()
    
    def get_user_by_username(self, username: str) -> User:
        statement = select(User).options(selectinload(User.preferences), selectinload(User.roles)).where(User.username == username).distinct()
        return self.session.exec(statement).first()
    
    def get_user_by_username_case_insensitive(self, username: str) -> User:
        """Get user by username with case-insensitive comparison"""
        statement = select(User).options(selectinload(User.preferences), selectinload(User.roles)).where(func.lower(User.username) == username.lower()).distinct()
        return self.session.exec(statement).first()
    
    def get_users_by_usernames(self, usernames: List[str]) -> Dict[str, User]:
        """
        Get multiple users by their usernames (case-insensitive).
        Returns a dictionary mapping username (lowercase) to User object.
        """
        if not usernames:
            return {}
        
        # Convert all usernames to lowercase for case-insensitive matching
        lowercase_usernames = [username.lower() for username in usernames if username]
        
        # Query all users with matching usernames (case-insensitive)
        statement = select(User).where(
            func.lower(User.username).in_(lowercase_usernames)
        )
        users = self.session.exec(statement).all()
        
        # Create a mapping of lowercase username to User object
        username_to_user = {}
        for user in users:
            username_to_user[user.username.lower()] = user
        
        return username_to_user

    def get_users(self, include_preferences: bool = False):
        query = select(User)
        if include_preferences:
            query = query.options(selectinload(User.preferences))
        # Always load roles
        query = query.options(selectinload(User.roles))
        return self.session.exec(query).all()

    def get_user_count(self) -> int:
        query = select(func.count(User.id))
        return self.session.exec(query).first()

    def create_user(self, user_create: UserCreate) -> User:
        user_data = user_create.model_dump()
        plain_password = user_data.pop("password", None)
        role_ids = user_data.pop("role_ids", None)
        if plain_password is None:
            raise ValueError("Password is required")
        
        # Check if username already exists (case-insensitive)
        username = user_data.get("username")
        if username:
            existing_user = self.get_user_by_username_case_insensitive(username)
            if existing_user:
                raise ValueError(f"Username '{username}' already exists")
        
        # Hash the password and add it under 'hashed_password'
        user_data["hashed_password"] = get_password_hash(plain_password)
        # Ensure 'active' is set to True if not provided
        if "active" not in user_data or user_data["active"] is None:
            user_data["active"] = True
        user = User(**user_data)
        if role_ids:
            roles = self.session.exec(select(Role).where(Role.id.in_(role_ids))).all()
            user.roles = roles
        self.session.add(user)
        self.session.commit()
        self.session.refresh(user)
        return user

    def update_user(self, user_id: uuid.UUID, user_update: UserUpdate) -> User:
        user = self.session.get(User, user_id)
        if not user:
            return None
        update_data = user_update.dict(exclude_unset=True)
        # Handle password
        if 'password' in update_data and update_data['password']:
            user.hashed_password = get_password_hash(update_data.pop('password'))
        # Handle roles
        if 'role_ids' in update_data and update_data['role_ids'] is not None:
            roles = self.session.exec(select(Role).where(Role.id.in_(update_data.pop('role_ids')))).all()
            user.roles = roles
        # Update other fields
        for key, value in update_data.items():
            setattr(user, key, value)
        user.date_modified = datetime.now(timezone.utc)
        self.session.add(user)
        self.session.commit()
        self.session.refresh(user)
        return user

    def delete_user(self, user_id: int) -> User:
        user = self.session.get(User, user_id)
        if not user:
            return None
        try:
            self.session.delete(user)
            self.session.commit()
            return user
        except IntegrityError:
            self.session.rollback()
            raise ValueError("User cannot be deleted because they are assigned to annotation activities or referenced elsewhere.")

    def download(self, url: str, user_id) -> str:
        """
        Downloads an asset from a URL and saves it to the specified subfolder.
        Args:
            url (str): The URL of the asset to download.
            subfolder (str): The subfolder to save the downloaded asset.
        Returns:
            str: The relative path to the saved asset.
        """
        image_path = self.file_manager.download(url, subfolder=f"{user_id}/images")
        return self.file_manager.url(image_path)

    def update_user_roles(self, user_id: uuid.UUID, role_ids: list[uuid.UUID]) -> User:
        user = self.session.get(User, user_id)
        if not user:
            return None
        roles = self.session.exec(select(Role).where(Role.id.in_(role_ids))).all()
        user.roles = roles
        self.session.add(user)
        self.session.commit()
        self.session.refresh(user)
        return user

    def bulk_create_users_from_csv(self, csv_content: str) -> Dict[str, Any]:
        """
        Bulk create or update users from CSV content.
        Updates existing users if username exists, otherwise creates new users.
        
        Expected CSV format:
        name,username,email,password,roles
        John Doe,johndoe,john@example.com,password123,"Annotator,Validator"
        """
        # Get existing users for checking (case-insensitive)
        existing_users = self.get_users()
        existing_users_by_username = {user.username.lower(): user for user in existing_users}
        
        # Parse CSV content
        csv_file = io.StringIO(csv_content)
        reader = csv.DictReader(csv_file)
        
        success_count = 0
        update_count = 0
        fail_count = 0
        created_users = []
        updated_users = []
        failed_users = []
        
        # Get all available roles for mapping
        all_roles = self.session.exec(select(Role)).all()
        role_name_to_id = {role.name.lower(): role.id for role in all_roles}
        
        for row_num, row in enumerate(reader, start=2):  # Start at 2 because row 1 is header
            try:
                # Validate required fields
                username = row.get('username', '').strip()
                name = row.get('name', '').strip()
                email = row.get('email', '').strip()
                password = row.get('password', '').strip()
                roles_str = row.get('roles', '').strip()
                
                if not all([username, name, email, password]):
                    failed_users.append({
                        'row': row_num,
                        'username': username or 'N/A',
                        'error': 'Missing required fields (username, name, email, password)'
                    })
                    fail_count += 1
                    continue
                
                # Parse roles
                role_ids = []
                if roles_str:
                    role_names = [r.strip() for r in roles_str.split(',')]
                    for role_name in role_names:
                        role_id = role_name_to_id.get(role_name.lower())
                        if role_id:
                            role_ids.append(role_id)
                
                # Check if username already exists
                existing_user = existing_users_by_username.get(username.lower())
                
                if existing_user:
                    # Update existing user
                    update_data = {
                        'name': name,
                        'email': email,
                        'password': password,
                        'role_ids': role_ids if role_ids else [],
                        'active': True
                    }
                    
                    updated_user = self.update_user(existing_user.id, UserUpdate(**update_data))
                    if updated_user:
                        updated_users.append(updated_user)
                        update_count += 1
                    else:
                        failed_users.append({
                            'row': row_num,
                            'username': username,
                            'error': 'Failed to update existing user'
                        })
                        fail_count += 1
                else:
                    # Create new user
                    user_data = {
                        'username': username,
                        'name': name,
                        'email': email,
                        'password': password,
                        'role_ids': role_ids if role_ids else None,
                        'active': True
                    }
                    
                    user_create = UserCreate(**user_data)
                    created_user = self.create_user(user_create)
                    created_users.append(created_user)
                    success_count += 1
                    
                    # Add to existing users to prevent duplicates within the same batch
                    existing_users_by_username[username.lower()] = created_user
                
            except Exception as e:
                failed_users.append({
                    'row': row_num,
                    'username': row.get('username', 'N/A'),
                    'error': str(e)
                })
                fail_count += 1
        
        return {
            'success_count': success_count,
            'update_count': update_count,
            'fail_count': fail_count,
            'created_users': created_users,
            'updated_users': updated_users,
            'failed_users': failed_users
        }
