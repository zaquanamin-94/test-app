"""Add pipeline_run_data_history table

Revision ID: e76056c4258b
Revises: 483c14d6e6a2
Create Date: 2025-08-01 11:55:48.235086

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql
import sqlmodel

# revision identifiers, used by Alembic.
revision: str = 'e76056c4258b'
down_revision: Union[str, None] = '483c14d6e6a2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('pipeline_run_data_history',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('pipeline_run_data_id', sa.Uuid(), nullable=False),
        sa.Column('pipeline_run_id', sa.Uuid(), nullable=False),
        sa.Column('data_fields', sa.JSON(), nullable=True),
        sa.Column('template_fields', sa.JSON(), nullable=True),
        sa.Column('reviewer', sa.Uuid(), nullable=True),
        sa.Column('assignee', sa.Uuid(), nullable=True),
        sa.Column('status', sa.String(50), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('created_by', sa.Uuid(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.Column('updated_by', sa.Uuid(), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('pipeline_run_data_history')