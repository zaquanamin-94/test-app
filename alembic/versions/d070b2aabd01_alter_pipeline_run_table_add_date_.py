"""alter pipeline_run table add date columns as new status indicator

Revision ID: d070b2aabd01
Revises: ec9056dce499
Create Date: 2025-08-20 15:21:56.423758

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

# revision identifiers, used by Alembic.
revision: str = 'd070b2aabd01'
down_revision: Union[str, None] = 'ec9056dce499'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Add new date columns
    op.add_column('pipeline_run', sa.Column('start_at', sa.DateTime(), nullable=True))
    op.add_column('pipeline_run', sa.Column('end_at', sa.DateTime(), nullable=True))
    op.add_column('pipeline_run', sa.Column('closed_at', sa.DateTime(), nullable=True))
    
    # Drop status column
    op.drop_column('pipeline_run', 'status')
    op.drop_column('pipeline_run', 'completion_date')
    op.drop_column('pipeline_run', 'completed_at')


def downgrade() -> None:
    """Downgrade schema."""
    # Add status column back
    op.add_column('pipeline_run', sa.Column('status', sa.String(length=50), nullable=True))
    op.add_column('pipeline_run', sa.Column('completion_date', sa.Date(), nullable=True))
    op.add_column('pipeline_run', sa.Column('completed_at', sa.DateTime(), nullable=True))
    
    # Drop date columns
    op.drop_column('pipeline_run', 'closed_at')
    op.drop_column('pipeline_run', 'end_at')
    op.drop_column('pipeline_run', 'start_at')
