"""Persisted, one-time account-role selection."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from ..core.dependencies import CurrentUser, require_ats_enabled, set_database_user_context
from ..db.session import get_db
from ..models.account import AccountRole
from ..models.profile import CandidateProfile
from ..schemas.accounts import AccountRoleIn, AccountRoleOut

router = APIRouter(prefix="/api/auth/account-role", tags=["auth"])


def _out(row: AccountRole | None) -> AccountRoleOut:
    if row is None:
        return AccountRoleOut()
    return AccountRoleOut(
        account_role=row.account_role,
        onboarding_completed=row.onboarding_completed,
        onboarding_completed_at=row.onboarding_completed_at,
        profile_completion_status=row.profile_completion_status,
    )


@router.get("", response_model=AccountRoleOut)
async def get_account_role(
    user: CurrentUser, db: AsyncSession = Depends(get_db)
) -> AccountRoleOut:
    await set_database_user_context(db, user["id"])
    row = await db.scalar(
        select(AccountRole).where(AccountRole.user_id == user["id"])
    )
    return _out(row)


@router.put("", response_model=AccountRoleOut)
async def select_account_role(
    payload: AccountRoleIn,
    user: CurrentUser,
    db: AsyncSession = Depends(get_db),
) -> AccountRoleOut:
    if not user.get("email_verified"):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Verify your email before choosing an account type.",
        )
    if payload.account_role == "recruiter":
        await require_ats_enabled(db)
    await set_database_user_context(db, user["id"])

    row = await db.scalar(
        select(AccountRole)
        .where(AccountRole.user_id == user["id"])
        .with_for_update()
    )
    if row:
        if row.account_role != payload.account_role:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "Your account type has already been selected.",
            )
        return _out(row)

    existing_profile = await db.scalar(
        select(CandidateProfile).where(
            CandidateProfile.supabase_user_id == user["id"]
        )
    )
    already_completed = bool(
        existing_profile and existing_profile.onboarding_completed
    )
    row = AccountRole(
        user_id=user["id"],
        account_role=payload.account_role,
        onboarding_completed=already_completed if payload.account_role == "candidate" else False,
        onboarding_completed_at=(
            existing_profile.onboarding_completed_at
            if already_completed and payload.account_role == "candidate"
            else None
        ),
        profile_completion_status=(
            "complete"
            if already_completed and payload.account_role == "candidate"
            else "in_progress"
        ),
    )
    db.add(row)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        existing = await db.scalar(
            select(AccountRole).where(AccountRole.user_id == user["id"])
        )
        if existing and existing.account_role == payload.account_role:
            return _out(existing)
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Your account type could not be changed because it was selected in another session.",
        ) from exc
    return _out(row)
