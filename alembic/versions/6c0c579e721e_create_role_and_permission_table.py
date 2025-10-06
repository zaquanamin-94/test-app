"""Create role and permission table

Revision ID: 6c0c579e721e
Revises: 15b1bbfaaa86
Create Date: 2025-06-30 04:47:09.080057

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

# revision identifiers, used by Alembic.
revision: str = '6c0c579e721e'
down_revision: Union[str, None] = '15b1bbfaaa86'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema for roles and permissions."""

    # Create role table
    op.create_table(
        'role',
        sa.Column('id', sa.Uuid, primary_key=True, default=sa.text('uuid()')),
        sa.Column('name', sa.String(100), nullable=False, unique=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )

    # Create permission table
    op.create_table(
        'permission',
        sa.Column('id', sa.Uuid, primary_key=True, default=sa.text('uuid()')),
        sa.Column('name', sa.String(150), nullable=False, unique=True),
        sa.Column('description', sa.String(255), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id')
    )

    # Create role_permission association table
    op.create_table(
        'role_permission',
        sa.Column('id', sa.Uuid, nullable=False, unique=True, default=sa.text('uuid()')),
        sa.Column('role_id', sa.Uuid, nullable=False),
        sa.Column('permission_id', sa.Uuid, nullable=False),
        sa.ForeignKeyConstraint(['role_id'], ['role.id']),
        sa.ForeignKeyConstraint(['permission_id'], ['permission.id']),
        sa.PrimaryKeyConstraint('role_id', 'permission_id'),
        sa.UniqueConstraint('role_id', 'permission_id', name='uq_role_permission'),
    )

    # Create user_role association table
    op.create_table(
        'user_role',
        sa.Column('id', sa.Uuid, nullable=False, unique=True, default=sa.text('uuid()')),
        sa.Column('user_id', sa.Uuid, nullable=False),
        sa.Column('role_id', sa.Uuid, nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['user.id']),
        sa.ForeignKeyConstraint(['role_id'], ['role.id']),
        sa.PrimaryKeyConstraint('user_id', 'role_id'),
        sa.UniqueConstraint('user_id', 'role_id', name='uq_user_role'),
    )

def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('user_role')
    op.drop_table('role_permission')
    op.drop_table('permission')
    op.drop_table('role')
