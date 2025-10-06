"""add performance indexes for pipeline_run_data

Revision ID: performance_indexes_001
Revises: e76056c4258b
Create Date: 2025-08-02

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'performance_indexes_001'
down_revision = 'e76056c4258b'
branch_labels = None
depends_on = None


def upgrade():
    # Add indexes for commonly queried columns
    op.create_index('idx_pipeline_run_data_pipeline_run_id', 'pipeline_run_data', ['pipeline_run_id'])
    op.create_index('idx_pipeline_run_data_status', 'pipeline_run_data', ['status'])
    op.create_index('idx_pipeline_run_data_assignee', 'pipeline_run_data', ['assignee'])
    op.create_index('idx_pipeline_run_data_reviewer', 'pipeline_run_data', ['reviewer'])
    op.create_index('idx_pipeline_run_data_composite', 'pipeline_run_data', ['pipeline_run_id', 'status'])


def downgrade():
    op.drop_index('idx_pipeline_run_data_pipeline_run_id', 'pipeline_run_data')
    op.drop_index('idx_pipeline_run_data_status', 'pipeline_run_data')
    op.drop_index('idx_pipeline_run_data_assignee', 'pipeline_run_data')
    op.drop_index('idx_pipeline_run_data_reviewer', 'pipeline_run_data')
    op.drop_index('idx_pipeline_run_data_composite', 'pipeline_run_data')