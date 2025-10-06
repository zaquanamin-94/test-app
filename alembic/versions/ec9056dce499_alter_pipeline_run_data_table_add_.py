"""Alter pipeline_run_data table add deleted column

Revision ID: ec9056dce499
Revises: performance_indexes_001
Create Date: 2025-08-19 14:42:08.906024

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

# revision identifiers, used by Alembic.
revision: str = 'ec9056dce499'
down_revision: Union[str, None] = 'performance_indexes_001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('pipeline_run_data', sa.Column('deleted', sa.Integer(), nullable=False, server_default='0'))
    op.create_index('ix_pipeline_run_data_deleted', 'pipeline_run_data', ['deleted'])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_pipeline_run_data_deleted', 'pipeline_run_data')
    op.drop_column('pipeline_run_data', 'deleted')