"""Object-Level Authorization (BOLA/IDOR) protection module.

Ensures that every resource access request is strictly scoped and validated
against the authenticated user's identity before returning or modifying data.
"""
from __future__ import annotations

import logging
import uuid
from typing import Any, TypeVar
from fastapi import HTTPException, status
from sqlalchemy import text, select
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncSession

T = TypeVar("T")
logger = logging.getLogger(__name__)


async def verify_object_ownership(
    db: AsyncSession,
    model: type[T],
    resource_id: Any,
    user_id: str,
    id_field_name: str = "id",
    owner_field_name: str = "user_id",
    *,
    for_update: bool = False,
) -> T:
    """Fetch a record and enforce Object-Level Authorization (BOLA/IDOR check).

    Raises:
        HTTP 404 NOT FOUND if the resource ID does not exist.
        HTTP 403 FORBIDDEN if the resource exists but is owned by another user.
    """
    id_attr = getattr(model, id_field_name)

    target_id = resource_id
    if isinstance(resource_id, str):
        try:
            target_id = uuid.UUID(resource_id)
        except ValueError:
            target_id = resource_id

    try:
        # PostgreSQL releases this row lock automatically on commit/rollback.
        # SQLite intentionally ignores FOR UPDATE in local tests.
        if for_update and db.bind and db.bind.dialect.name == "postgresql":
            await db.execute(text("SET LOCAL lock_timeout = '3s'"))
        query = select(model).where(id_attr == target_id)
        if for_update:
            query = query.with_for_update()
        row = await db.scalar(query)
    except DBAPIError as exc:
        if for_update:
            logger.warning("Database lock conflict while loading %s %s", model.__name__, resource_id)
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This record is being updated. Please retry.") from exc
        row = None
    except Exception:
        row = None

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resource not found",
        )

    actual_owner = str(getattr(row, owner_field_name, ""))
    if actual_owner != str(user_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Object Level Authorization Check Failed (IDOR Protection)",
        )

    return row
