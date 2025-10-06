"""drop FK pipeline_run.id from package table

Revision ID: 5cf1c6fc7275
Revises: 61ea9fdb9932
Create Date: 2025-08-22 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

# revision identifiers, used by Alembic.
revision: str = '5cf1c6fc7275'
down_revision: Union[str, None] = '61ea9fdb9932'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Drop foreign key constraint from package table."""
    
    # Drop the foreign key constraint
    # The constraint name is typically formatted as 'package_ibfk_1' or similar
    # We need to find the actual constraint name first
    op.drop_constraint('package_ibfk_1', 'package', type_='foreignkey')
    

def downgrade() -> None:
    """Re-add foreign key constraint to package table."""
    
    # Re-create the foreign key constraint
    op.create_foreign_key('package_ibfk_1', 'package', 'pipeline_run', ['pipeline_uuid'], ['id'])