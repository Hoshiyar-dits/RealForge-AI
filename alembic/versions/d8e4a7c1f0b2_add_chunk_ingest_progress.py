"""add embedding chunk progress to documents

Revision ID: d8e4a7c1f0b2
Revises: c7d2e8f1a9b3
Create Date: 2026-12-02 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "d8e4a7c1f0b2"
down_revision: Union[str, Sequence[str], None] = "c7d2e8f1a9b3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("documents", sa.Column("chunks_done", sa.Integer(), server_default="0", nullable=False))
    op.add_column("documents", sa.Column("chunks_total", sa.Integer(), server_default="0", nullable=False))


def downgrade() -> None:
    op.drop_column("documents", "chunks_total")
    op.drop_column("documents", "chunks_done")
