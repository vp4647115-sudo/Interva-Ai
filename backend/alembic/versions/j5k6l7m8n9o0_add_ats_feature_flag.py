"""Add a database-backed ATS feature flag and audit history.

Revision ID: j5k6l7m8n9o0
Revises: h4i5j6k7l8m9
Create Date: 2026-12-01
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op


revision = "j5k6l7m8n9o0"
down_revision = "h4i5j6k7l8m9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "feature_flags",
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("enabled", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("updated_by", sa.String(length=64), nullable=True),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("name"),
    )
    op.create_table(
        "feature_flag_audits",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("flag_name", sa.String(length=100), nullable=False),
        sa.Column("old_enabled", sa.Boolean(), nullable=False),
        sa.Column("new_enabled", sa.Boolean(), nullable=False),
        sa.Column("changed_by", sa.String(length=64), nullable=False),
        sa.Column(
            "changed_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["flag_name"], ["feature_flags.name"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    flags = sa.table(
        "feature_flags",
        sa.column("name", sa.String(length=100)),
        sa.column("enabled", sa.Boolean()),
    )
    op.bulk_insert(flags, [{"name": "ats", "enabled": False}])


def downgrade() -> None:
    op.drop_table("feature_flag_audits")
    op.drop_table("feature_flags")
