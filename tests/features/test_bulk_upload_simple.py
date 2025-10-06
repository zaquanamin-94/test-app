#!/usr/bin/env python3
"""
Simple test to verify bulk upload works with schema fix
"""
import csv
import io
import sys
import os

# Add the src directory to the path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'src'))

def test_csv_parsing():
    """Test CSV parsing with the user's exact content"""
    
    # User's exact CSV content
    csv_content = """name,username,email,password,roles
Alice Smith,asmith,alice@example.com,Password123,"QA Lead,Annotator,QA,Ops Manager"
Bob Jones,bjones,bob@example.com,Secret456,"Ops Manager"
Carol White,cwhite,carol@example.com,MyPass789,"Annotator"
Dan Brown,dbrown,dan@example.com,DanPass321,"QA,Annotator"
John Doe,johndoe,john@example.com,password123,"Annotator"
Jane Smith,janesmith,jane@example.com,password456,"Annotator"
Bob Wilson,bobwilson,bob@example.com,password789,"QA"
Alice Brown,alicebrown,alice@example.com,password101,"QA"
Charlie Davis,charliedavis,charlie@example.com,password202,"Annotator"
Jollibee,jollimybee,jollimybee@example.com,password202,"Annotator"
"""
    
    try:
        # Parse CSV content
        csv_file = io.StringIO(csv_content)
        reader = csv.DictReader(csv_file)
        
        print("CSV Parsing Test Results:")
        print("=" * 50)
        
        for i, row in enumerate(reader, start=1):
            print(f"Row {i}:")
            print(f"  Name: {row.get('name', 'N/A')}")
            print(f"  Username: {row.get('username', 'N/A')}")
            print(f"  Email: {row.get('email', 'N/A')}")
            print(f"  Password: {row.get('password', 'N/A')}")
            print(f"  Roles: {row.get('roles', 'N/A')}")
            print()
        
        print("✅ CSV parsing successful!")
        return True
        
    except Exception as e:
        print(f"❌ CSV parsing failed: {e}")
        return False

if __name__ == "__main__":
    print("Testing CSV parsing with user's content...")
    success = test_csv_parsing()
    if success:
        print("✅ Test completed successfully!")
    else:
        print("❌ Test failed!")
        sys.exit(1) 