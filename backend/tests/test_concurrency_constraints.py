"""Database-level invariants for concurrent API workers.

The PostgreSQL deployment enforces these constraints even when two separate
workers pass an application-level existence check at the same time.
"""
from __future__ import annotations

import asyncio

import pytest
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.db.session import Base
from app.models.interview import InterviewTurn
from app.models.onboarding import Skill


def test_duplicate_skill_writes_are_rejected_by_the_database(tmp_path) -> None:
    """A second worker cannot create duplicate logical records."""
    async def run() -> None:
        engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'locks.db'}")
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        async with sessions() as db:
            db.add(Skill(user_id="same-user", name="Python", level=3))
            await db.commit()
        async with sessions() as db:
            db.add(Skill(user_id="same-user", name="Python", level=3))
            with pytest.raises(IntegrityError):
                await db.commit()
            await db.rollback()
        async with sessions() as db:
            assert len((await db.scalars(select(Skill))).all()) == 1
        await engine.dispose()

    asyncio.run(run())


def test_interview_turn_schema_has_per_session_turn_constraint() -> None:
    assert any(
        constraint.name == "uq_interview_turns_session_turn"
        for constraint in InterviewTurn.__table__.constraints
    )
