"""add internal_uuid to pipeline_run_annotator_updates

Revision ID: 219702429f8
Revises: 07c1862cd807
Create Date: 2025-07-28 18:35:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes

# revision identifiers, used by Alembic.
revision: str = '219702429f8'
down_revision: Union[str, None] = '07c1862cd807'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add internal_uuid column and create composite unique constraint."""
    
    # Add internal_uuid column
    op.add_column('pipeline_run_annotator_updates', 
                  sa.Column('internal_uuid', sa.Uuid(), nullable=True))
    
    # Create index on internal_uuid
    op.create_index('idx_internal_uuid', 'pipeline_run_annotator_updates', ['internal_uuid'])


def downgrade() -> None:
    """Remove internal_uuid column and constraints."""
    
    # Drop index
    op.drop_index('idx_internal_uuid', 'pipeline_run_annotator_updates')
    
    # Drop column
    op.drop_column('pipeline_run_annotator_updates', 'internal_uuid')