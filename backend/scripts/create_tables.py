"""One-time idempotent schema bootstrapper for Supabase / PostgreSQL.

Creates any missing tables defined in SQLAlchemy ORM models using
``Base.metadata.create_all`` with ``NullPool`` and ``statement_cache_size=0``
so it works safely through Supabase PgBouncer or direct connections.

Usage (from ``backend/``):
    DATABASE_URL="postgresql://..." python scripts/create_tables.py
"""
from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import normalize_database_url  # noqa: E402
from app.db.session import Base  # noqa: E402
import app.models  # noqa: E402, F401  -- registers all ORM tables on Base.metadata


async def create_all_tables() -> None:
    load_dotenv(BACKEND_DIR / ".env")
    raw_url = os.getenv("DATABASE_URL", "").strip()
    if not raw_url:
        raise RuntimeError(
            "DATABASE_URL is not set. Export your Supabase PostgreSQL URI before running this script."
        )

    database_url = normalize_database_url(raw_url)
    if not database_url.lower().startswith("postgresql+asyncpg://"):
        raise RuntimeError(
            f"Expected a PostgreSQL DATABASE_URL, got: {database_url.split('://', 1)[0]}"
        )

    engine = create_async_engine(
        database_url,
        echo=False,
        poolclass=NullPool,
        connect_args={"statement_cache_size": 0},
    )
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        table_names = sorted(Base.metadata.tables.keys())
        print(f"Verified/created {len(table_names)} tables: {', '.join(table_names)}")
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(create_all_tables())
