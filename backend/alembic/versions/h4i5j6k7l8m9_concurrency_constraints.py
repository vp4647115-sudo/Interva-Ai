"""enforce per-user and per-session concurrency invariants

Revision ID: h4i5j6k7l8m9
Revises: e1f2a3b4c5d6, g2h3i4j5k6l7
Create Date: 2026-12-01
"""
from __future__ import annotations

from alembic import op


revision = "h4i5j6k7l8m9"
down_revision = ("e1f2a3b4c5d6", "g2h3i4j5k6l7")
branch_labels = None
depends_on = None


def upgrade() -> None:
    # These are correctness constraints, not application-only checks: they
    # protect independent API workers and direct administrative access alike.
    op.create_unique_constraint("uq_skills_user_name", "skills", ["user_id", "name"])
    op.create_unique_constraint(
        "uq_interview_turns_session_turn", "interview_turns", ["session_id", "turn_number"]
    )


def downgrade() -> None:
    op.drop_constraint("uq_interview_turns_session_turn", "interview_turns", type_="unique")
    op.drop_constraint("uq_skills_user_name", "skills", type_="unique")
