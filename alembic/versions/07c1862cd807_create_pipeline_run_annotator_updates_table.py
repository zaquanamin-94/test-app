"""create pipeline_run_annotator_updates table

Revision ID: 07c1862cd807
Revises: 48a850e6d8d6
Create Date: 2025-07-26 13:17:11.604086

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes

# revision identifiers, used by Alembic.
revision: str = '07c1862cd807'
down_revision: Union[str, None] = '48a850e6d8d6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    
    # Create pipeline_run_annotator_updates table
    op.create_table('pipeline_run_annotator_updates',
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('pipeline_run_id', sa.Uuid(), nullable=False),
    sa.Column('payload', sa.JSON(), nullable=False),
    sa.Column('merge_status', sqlmodel.sql.sqltypes.AutoString(), nullable=False, server_default='pending'),
    sa.Column('updated_at', sa.DateTime(), nullable=False),
    sa.Column('updated_by', sa.Uuid(), nullable=False),
    sa.PrimaryKeyConstraint('id')
    )
    
    # Add indexes for performance
    op.create_index('idx_merge_status', 'pipeline_run_annotator_updates', ['merge_status'])
    op.create_index('idx_pipeline_run_id', 'pipeline_run_annotator_updates', ['pipeline_run_id'])
    op.create_index('idx_merge_status_pipeline_run', 'pipeline_run_annotator_updates', ['merge_status', 'pipeline_run_id'])


def downgrade() -> None:
    """Downgrade schema."""
    # Drop indexes first
    op.drop_index('idx_merge_status_pipeline_run', 'pipeline_run_annotator_updates')
    op.drop_index('idx_pipeline_run_id', 'pipeline_run_annotator_updates')
    op.drop_index('idx_merge_status', 'pipeline_run_annotator_updates')
    
    # Drop pipeline_run_annotator_updates table
    op.drop_table('pipeline_run_annotator_updates')
