"""modify taxonomy category prompt column

Revision ID: modify_taxonomy_category_prompt
Revises: 9e078c372f5a
Create Date: 2024-03-21 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel.sql.sqltypes

# revision identifiers, used by Alembic.
revision: str = 'modify_taxonomy_category_prompt'
down_revision: Union[str, None] = '9e078c372f5a'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Modify the prompt column to use TEXT type
    op.alter_column('taxonomy_category', 'prompt',
                   existing_type=sqlmodel.sql.sqltypes.AutoString(),
                   type_=sa.Text(),
                   existing_nullable=True)


def downgrade() -> None:
    """Downgrade schema."""
    # Convert back to VARCHAR
    op.alter_column('taxonomy_category', 'prompt',
                   existing_type=sa.Text(),
                   type_=sqlmodel.sql.sqltypes.AutoString(),
                   existing_nullable=True) 