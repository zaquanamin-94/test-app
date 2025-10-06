#!/usr/bin/env python3
"""
Test script to verify bulk update functionality
"""
import csv
import io
import sys
import os

# Add the src directory to the path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'src'))

from src.user.user_service import UserService
from src.utils.db import get_session

def test_bulk_update():
    """Test the bulk update functionality"""
    
    # Test CSV content with existing and new users
    csv_content = """name,username,email,password,roles
Alice Smith,asmith,alice@example.com,Password123,"QA Lead,Annotator,QA,Ops Manager"
Bob Jones,bjones,bob@example.com,Secret456,"Ops Manager"
Carol White,cwhite,carol@example.com,MyPass789,"Annotator"
Dan Brown,dbrown,dan@example.com,DanPass321,"QA,Annotator"
John Doe,johndoe,john@example.com,password123,"Annotator"
Jane Smith,janesmith,jane@example.com,password456,"Annotator"
Bob Wilson,bobwilson,bob@example.com,password789,"Admin"
Alice Brown,alicebrown,alice@example.com,password101,"QA"
Charlie Davis,charliedavis,charlie@example.com,password202,"Annotator"
"""
    
    # Get database session
    session = next(get_session())
    service = UserService(session)
    
    try:
        # Test bulk upload (first time - should create users)
        print("First upload - creating users...")
        result1 = service.bulk_create_users_from_csv(csv_content)
        
        print("First upload results:")
        print(f"Created: {result1['success_count']}")
        print(f"Updated: {result1['update_count']}")
        print(f"Failed: {result1['fail_count']}")
        
        # Test bulk upload (second time - should update existing users)
        print("\nSecond upload - updating existing users...")
        result2 = service.bulk_create_users_from_csv(csv_content)
        
        print("Second upload results:")
        print(f"Created: {result2['success_count']}")
        print(f"Updated: {result2['update_count']}")
        print(f"Failed: {result2['fail_count']}")
        
        # Verify that second upload had updates
        if result2['update_count'] > 0:
            print("✅ Update functionality working correctly!")
            return True
        else:
            print("❌ No users were updated in second upload")
            return False
        
    except Exception as e:
        print(f"Error during test: {e}")
        return False
    finally:
        session.close()

if __name__ == "__main__":
    print("Testing bulk update functionality...")
    success = test_bulk_update()
    if success:
        print("✅ Test completed successfully!")
    else:
        print("❌ Test failed!")
        sys.exit(1) 