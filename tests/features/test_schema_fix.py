#!/usr/bin/env python3
"""
Test script to verify the schema fix for UserModel
"""
import sys
import os

# Add the src directory to the path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'src'))

from src.user.user_schema import UserModel
from src.utils.db import get_session
from src.user.user_service import UserService

def test_schema_validation():
    """Test that UserModel can properly validate ORM objects"""
    
    # Get database session
    session = next(get_session())
    service = UserService(session)
    
    try:
        # Get a user with roles and permissions
        users = service.get_users()
        if not users:
            print("No users found in database")
            return False
        
        user = users[0]
        print(f"Testing with user: {user.username}")
        print(f"User has {len(user.roles)} roles")
        
        # Try to create UserModel from ORM object
        try:
            user_model = UserModel.from_orm(user)
            print("✅ UserModel validation successful!")
            print(f"User: {user_model.username}")
            print(f"Roles: {[r.name for r in user_model.roles]}")
            print(f"Permissions: {len(user_model.permissions)} permissions")
            return True
        except Exception as e:
            print(f"❌ UserModel validation failed: {e}")
            return False
        
    except Exception as e:
        print(f"Error during test: {e}")
        return False
    finally:
        session.close()

if __name__ == "__main__":
    print("Testing UserModel schema validation...")
    success = test_schema_validation()
    if success:
        print("✅ Schema fix working correctly!")
    else:
        print("❌ Schema fix failed!")
        sys.exit(1) 