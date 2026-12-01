"""FastAPI dependencies for authentication and role checks.

Candidate and admin authorization are architecturally separate (rule.md §6):
`require_mfa_enrolled` additionally demands an email in the admin allowlist,
a verified address, and an MFA sign-in factor.
"""
from __future__ import annotations

from typing import Any, Annotated

from fastapi import Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from .security import bearer_scheme, get_bearer_token, is_admin_email, verify_firebase_id_token, HTTPAuthorizationCredentials
from ..db.session import get_db
from ..models.account import AccountRole
from ..models.feature_flag import FeatureFlag


async def get_current_user(
    token: Annotated[str, Depends(get_bearer_token)],
) -> dict[str, Any]:
    claims = verify_firebase_id_token(token)
    return {
        "id": claims["uid"],
        "email": claims.get("email", ""),
        "email_verified": claims.get("email_verified", False),
        "claims": claims,
    }


CurrentUser = Annotated[dict[str, Any], Depends(get_current_user)]


async def get_optional_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)] = None,
) -> dict[str, Any] | None:
    if not credentials or not credentials.credentials:
        return None
    try:
        claims = verify_firebase_id_token(credentials.credentials)
        return {
            "id": claims["uid"],
            "email": claims.get("email", ""),
            "email_verified": claims.get("email_verified", False),
            "claims": claims,
        }
    except Exception:
        return None


OptionalUser = Annotated[dict[str, Any] | None, Depends(get_optional_user)]


async def require_mfa_enrolled(user: CurrentUser) -> dict[str, Any]:
    """Require allowlist membership, verified email, and MFA enrollment."""
    if not is_admin_email(user["email"]):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not an admin account")
    if not user.get("email_verified"):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin email must be verified")

    firebase_claims = user.get("claims", {}).get("firebase", {})
    if not firebase_claims.get("sign_in_second_factor"):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Admin sign-in must use MFA")
    return user


AdminUser = Annotated[dict[str, Any], Depends(require_mfa_enrolled)]


async def set_database_user_context(db: AsyncSession, user_id: str) -> None:
    """Set transaction-local identity for PostgreSQL RLS policies."""
    if db.get_bind().dialect.name == "postgresql":
        await db.execute(select(func.set_config("app.user_id", user_id, True)))


async def require_ats_enabled(db: Annotated[AsyncSession, Depends(get_db)]) -> None:
    """Fail closed when the ATS is disabled or its runtime flag is missing."""
    flag = await db.scalar(select(FeatureFlag).where(FeatureFlag.name == "ats"))
    if flag is None:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "ATS feature configuration is unavailable.",
        )
    if not flag.enabled:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "ATS is currently unavailable.")


async def require_recruiter(
    user: CurrentUser,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    await require_ats_enabled(db)
    await set_database_user_context(db, user["id"])
    role = await db.scalar(
        select(AccountRole).where(AccountRole.user_id == user["id"])
    )
    if not role or role.account_role != "recruiter":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "A recruiter account is required.")
    return user


RecruiterUser = Annotated[dict[str, Any], Depends(require_recruiter)]


async def require_candidate(
    user: CurrentUser,
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    await set_database_user_context(db, user["id"])
    role = await db.scalar(
        select(AccountRole).where(AccountRole.user_id == user["id"])
    )
    if not role or role.account_role != "candidate":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "A candidate account is required.")
    return user


CandidateUser = Annotated[dict[str, Any], Depends(require_candidate)]
