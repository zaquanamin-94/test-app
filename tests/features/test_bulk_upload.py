#!/usr/bin/env python3
"""
Simple test script to verify bulk upload functionality
"""
import csv
import io
import sys
import os

# Add the src directory to the path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'src'))

from src.user.user_service import UserService
from src.utils.db import get_session

def test_bulk_upload():
    """Test the bulk upload functionality"""
    
    # Create test CSV content
    csv_content = """name,username,email,password,roles
John Doe,johndoe,john@example.com,password123,"Annotator,Validator"
Jane Smith,janesmith,jane@example.com,password456,"Annotator"
Bob Wilson,bobwilson,bob@example.com,password789,"Admin"
Alice Brown,alicebrown,alice@example.com,password101,"Validator"
"""
    
    # Get database session
    session = next(get_session())
    service = UserService(session)
    
    try:
        # Test bulk upload
        result = service.bulk_create_users_from_csv(csv_content)
        
        print("Bulk upload test results:")
        print(f"Success count: {result['success_count']}")
        print(f"Skip count: {result['skip_count']}")
        print(f"Fail count: {result['fail_count']}")
        print(f"Created users: {len(result['created_users'])}")
        print(f"Skipped users: {result['skipped_users']}")
        print(f"Failed users: {result['failed_users']}")
        
        # Test duplicate username handling
        print("\nTesting duplicate username handling...")
        result2 = service.bulk_create_users_from_csv(csv_content)
        print(f"Second upload - Success: {result2['success_count']}, Skip: {result2['skip_count']}")
        
        return True
        
    except Exception as e:
        print(f"Error during test: {e}")
        return False
    finally:
        session.close()

if __name__ == "__main__":
    print("Testing bulk upload functionality...")
    success = test_bulk_upload()
    if success:
        print("✅ Test completed successfully!")
    else:
        print("❌ Test failed!")
        sys.exit(1) 