"""Auth routes. Registration, login, email verification, password reset, and
Google sign-in all happen client-side via the Firebase SDK; the backend only
verifies Firebase ID tokens and syncs a candidate profile row (rule.md §2:
no credential duplication).

The onboarding email is sent at most once after completion. The onboarding
finish and auth sync paths use the database claim flags so concurrent requests
do not send duplicate messages. /me reports database-owned state for routing."""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from ..core.dependencies import CandidateUser, CurrentUser, set_database_user_context
from ..core.email_service import dispatch_login_notification_email, dispatch_welcome_email
from ..core.storage import StorageError, delete_user_file
from ..db.session import get_db
from ..models.communication import CommunicationSession
from ..models.account import AccountRole, Organization, OrganizationMember, RecruiterProfile
from ..models.interview import InterviewReport, InterviewTurn
from ..models.onboarding import (
    CareerPreference,
    Certificate,
    Education,
    Experience,
    Language,
    OnboardingState,
    Skill,
)
from ..models.phase3 import InterviewSession, Resume
from ..models.profile import CandidateProfile
from ..schemas.auth import MessageResponse, ProfileIn, ProfileOut, UserOut
from .onboarding import _mark_email_result, get_onboarding_details

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/auth", tags=["auth"])


async def _ensure_profile_row(db: AsyncSession, claims: dict) -> bool:
    """Create the candidate profile row on first authenticated request;
    never overwrite candidate-entered data. Returns True when the row was
    just created (i.e. this is the user's first login)."""
    uid = claims["uid"]
    existing = await db.scalar(
        select(CandidateProfile).where(CandidateProfile.supabase_user_id == uid)
    )
    if existing:
        return False
    db.add(
        CandidateProfile(
            supabase_user_id=uid,
            email=claims.get("email", ""),
            full_name=(claims.get("name") or claims.get("display_name")),
            consent_terms=True,
        )
    )
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        return False
    return True


@router.post("/sync", response_model=UserOut)
async def sync_session(user: CurrentUser, db: AsyncSession = Depends(get_db)) -> UserOut:
    """Called by the frontend after any successful Firebase sign-in so the
    backend can verify the ID token and upsert the profile row.

    Automatically dispatches the HTML welcome email containing user onboarding details
    from the admin email after onboarding is completed."""
    try:
        return await _sync_session(user, db)
    except SQLAlchemyError as exc:
        logger.exception("Authentication sync failed because of a database error.")
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Authentication synchronization is temporarily unavailable.",
        ) from exc


async def _sync_session(user: dict[str, Any], db: AsyncSession) -> UserOut:
    await _ensure_profile_row(db, user["claims"])
    await set_database_user_context(db, user["id"])
    profile = await db.scalar(
        select(CandidateProfile).where(CandidateProfile.supabase_user_id == user["id"])
    )
    account_role = await db.scalar(
        select(AccountRole).where(AccountRole.user_id == user["id"])
    )

    # Keep CandidateProfile.onboarding_completed and OnboardingState.finished in sync
    state = await db.scalar(
        select(OnboardingState).where(OnboardingState.user_id == user["id"])
    )
    is_completed = (
        bool(account_role.onboarding_completed)
        if account_role
        else bool((profile and profile.onboarding_completed) or (state and state.finished))
    )
    if account_role and account_role.account_role == "candidate":
        if account_role.onboarding_completed != is_completed:
            account_role.onboarding_completed = is_completed
            account_role.profile_completion_status = (
                "complete" if is_completed else "in_progress"
            )
            account_role.onboarding_completed_at = (
                account_role.onboarding_completed_at
                or (profile.onboarding_completed_at if profile else None)
            )
            await db.commit()
    if (
        account_role
        and account_role.account_role == "candidate"
        and profile
        and profile.onboarding_completed != is_completed
    ):
        profile.onboarding_completed = is_completed
        await db.commit()
    if account_role and account_role.account_role == "candidate" and state and state.finished != is_completed:
        state.finished = is_completed
        await db.commit()

    # Automated welcome email dispatch on login after onboarding is completed:
    if (
        account_role
        and account_role.account_role == "candidate"
        and profile
        and is_completed
        and not profile.welcome_email_sent
        and not profile.welcome_email_claimed
        and user.get("email")
    ):
        claim = await db.execute(
            update(CandidateProfile)
            .where(
                CandidateProfile.supabase_user_id == user["id"],
                CandidateProfile.welcome_email_sent.is_(False),
                CandidateProfile.welcome_email_claimed.is_(False),
            )
            .values(welcome_email_claimed=True)
        )
        await db.commit()
        if claim.rowcount == 1:
            details = await get_onboarding_details(db, user["id"])
            dispatch_welcome_email(
                to_email=user["email"],
                on_result=lambda ok: _mark_email_result(user["id"], ok),
                **details,
            )
            await db.refresh(profile)

    return UserOut(
        id=user["id"],
        email=user["email"],
        full_name=user["claims"].get("name"),
        email_verified=bool(user.get("email_verified")),
        onboarding_completed=is_completed,
        welcome_email_sent=bool(profile.welcome_email_sent) if profile else False,
        account_role=account_role.account_role if account_role else None,
        profile_completion_status=(
            account_role.profile_completion_status if account_role else "not_started"
        ),
    )


@router.post(
    "/login-notification",
    response_model=MessageResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def send_login_notification(user: CurrentUser) -> MessageResponse:
    """Queue an HTML security email after an explicit successful sign-in."""
    email = user["email"].strip()
    if not email:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "A verified account email is required for login notifications.",
        )

    auth_time = user["claims"].get("auth_time")
    if not isinstance(auth_time, (int, float)):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "The authenticated session is missing its sign-in time.",
        )
    login_time = datetime.fromtimestamp(auth_time, tz=timezone.utc).strftime(
        "%B %d, %Y at %H:%M UTC"
    )
    dispatch_login_notification_email(
        to_email=email,
        user_name=user["claims"].get("name") or user["claims"].get("display_name"),
        login_time=login_time,
    )
    return MessageResponse(message="Login notification email queued.")


@router.get("/profile", response_model=ProfileOut)
async def get_profile(user: CandidateUser, db: AsyncSession = Depends(get_db)) -> ProfileOut:
    """Return the authenticated user's full profile including activity stats."""
    profile = await db.scalar(
        select(CandidateProfile).where(CandidateProfile.supabase_user_id == user["id"])
    )
    # Aggregate stats
    interviews_conducted = await db.scalar(
        select(func.count()).select_from(InterviewSession)
        .where(InterviewSession.user_id == user["id"],
               InterviewSession.status.in_(["completed"]))
    ) or 0
    mock_interviews_count = await db.scalar(
        select(func.count()).select_from(InterviewSession)
        .where(InterviewSession.user_id == user["id"])
    ) or 0
    upcoming_interviews_count = await db.scalar(
        select(func.count()).select_from(InterviewSession)
        .where(InterviewSession.user_id == user["id"],
               InterviewSession.status.in_(["draft", "in_progress"]))
    ) or 0
    resources_count = await db.scalar(
        select(func.count()).select_from(Resume)
        .where(Resume.user_id == user["id"])
    ) or 0
    return ProfileOut(
        id=user["id"],
        email=user["email"],
        full_name=profile.full_name if profile else None,
        phone=profile.phone if profile else None,
        location=profile.location if profile else None,
        birth_date=profile.birth_date if profile else None,
        target_role=profile.target_role if profile else None,
        bio=profile.bio if profile else None,
        subscription_plan="Pro Master AI Plan",
        subscription_status="Active",
        interviews_conducted=interviews_conducted,
        resources_count=resources_count,
        upcoming_interviews_count=upcoming_interviews_count,
        mock_interviews_count=mock_interviews_count,
        onboarding_completed=bool(profile.onboarding_completed) if profile else False,
    )


@router.put("/profile", response_model=ProfileOut)
async def update_profile(
    payload: ProfileIn, user: CandidateUser, db: AsyncSession = Depends(get_db)
) -> ProfileOut:
    """Update editable profile fields (name, phone, location, birth_date, target_role, bio)."""
    profile = await db.scalar(
        select(CandidateProfile).where(CandidateProfile.supabase_user_id == user["id"])
    )
    if not profile:
        from fastapi import HTTPException, status as http_status
        raise HTTPException(http_status.HTTP_404_NOT_FOUND, "Profile not found. Please log in again.")
    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(profile, key, value)
    await db.commit()
    await db.refresh(profile)
    # Re-fetch stats
    interviews_conducted = await db.scalar(
        select(func.count()).select_from(InterviewSession)
        .where(InterviewSession.user_id == user["id"],
               InterviewSession.status.in_(["completed"]))
    ) or 0
    mock_interviews_count = await db.scalar(
        select(func.count()).select_from(InterviewSession)
        .where(InterviewSession.user_id == user["id"])
    ) or 0
    upcoming_interviews_count = await db.scalar(
        select(func.count()).select_from(InterviewSession)
        .where(InterviewSession.user_id == user["id"],
               InterviewSession.status.in_(["draft", "in_progress"]))
    ) or 0
    resources_count = await db.scalar(
        select(func.count()).select_from(Resume)
        .where(Resume.user_id == user["id"])
    ) or 0
    return ProfileOut(
        id=user["id"],
        email=user["email"],
        full_name=profile.full_name,
        phone=profile.phone,
        location=profile.location,
        birth_date=profile.birth_date,
        target_role=profile.target_role,
        bio=profile.bio,
        subscription_plan="Pro Master AI Plan",
        subscription_status="Active",
        interviews_conducted=interviews_conducted,
        resources_count=resources_count,
        upcoming_interviews_count=upcoming_interviews_count,
        mock_interviews_count=mock_interviews_count,
        onboarding_completed=bool(profile.onboarding_completed),
    )


@router.post("/logout", response_model=MessageResponse)
async def logout() -> MessageResponse:
    # Firebase sessions are revoked client-side; nothing to do server-side.
    return MessageResponse(message="Logged out.")


@router.delete("/account", response_model=MessageResponse)
async def delete_account(user: CurrentUser, db: AsyncSession = Depends(get_db)) -> MessageResponse:
    """Delete the authenticated user's application data and stored files."""
    uid = user["id"]
    await set_database_user_context(db, uid)
    storage_keys = (
        await db.scalars(
            select(Resume.storage_key).where(
                Resume.user_id == uid, Resume.storage_key.is_not(None)
            )
        )
    ).all()
    certificate_keys = (
        await db.scalars(
            select(Certificate.storage_key).where(
                Certificate.user_id == uid, Certificate.storage_key.is_not(None)
            )
        )
    ).all()

    all_storage_keys = [key for key in [*storage_keys, *certificate_keys] if key]
    if any(not key.startswith(f"users/{uid}/") for key in all_storage_keys):
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "Account files could not be safely removed. Please contact support.",
        )

    for storage_key in all_storage_keys:
        try:
            delete_user_file(storage_key)
        except StorageError as exc:
            raise HTTPException(
                status.HTTP_502_BAD_GATEWAY,
                "Account files could not be removed. Please try again.",
            ) from exc

    user_sessions = select(InterviewSession.id).where(InterviewSession.user_id == uid)
    await db.execute(delete(InterviewTurn).where(InterviewTurn.session_id.in_(user_sessions)))
    await db.execute(delete(InterviewReport).where(InterviewReport.user_id == uid))
    await db.execute(delete(CommunicationSession).where(CommunicationSession.user_id == uid))
    await db.execute(delete(Resume).where(Resume.user_id == uid))
    await db.execute(delete(InterviewSession).where(InterviewSession.user_id == uid))
    await db.execute(delete(Education).where(Education.user_id == uid))
    await db.execute(delete(Experience).where(Experience.user_id == uid))
    await db.execute(delete(Skill).where(Skill.user_id == uid))
    await db.execute(delete(Language).where(Language.user_id == uid))
    await db.execute(delete(Certificate).where(Certificate.user_id == uid))
    await db.execute(delete(CareerPreference).where(CareerPreference.user_id == uid))
    await db.execute(delete(OnboardingState).where(OnboardingState.user_id == uid))
    owned_organizations = select(Organization.id).where(Organization.created_by == uid)
    await db.execute(delete(RecruiterProfile).where(RecruiterProfile.user_id == uid))
    await db.execute(delete(OrganizationMember).where(OrganizationMember.user_id == uid))
    await db.execute(delete(Organization).where(Organization.id.in_(owned_organizations)))
    await db.execute(delete(AccountRole).where(AccountRole.user_id == uid))
    await db.execute(delete(CandidateProfile).where(CandidateProfile.supabase_user_id == uid))
    await db.commit()
    return MessageResponse(message="Account data deleted.")


@router.get("/me", response_model=UserOut)
async def me(user: CurrentUser, db: AsyncSession = Depends(get_db)) -> UserOut:
    try:
        await _ensure_profile_row(db, user["claims"])
        await set_database_user_context(db, user["id"])
        profile = await db.scalar(
            select(CandidateProfile).where(CandidateProfile.supabase_user_id == user["id"])
        )
        account_role = await db.scalar(
            select(AccountRole).where(AccountRole.user_id == user["id"])
        )
    except (SQLAlchemyError, OSError, TimeoutError) as exc:
        logger.exception("Database error while resolving /api/auth/me for user %s", user["id"])
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unable to verify user profile with the database.",
        ) from exc

    return UserOut(
        id=user["id"],
        email=user["email"],
        full_name=profile.full_name if profile else user["claims"].get("name"),
        email_verified=bool(user.get("email_verified")),
        onboarding_completed=(
            account_role.onboarding_completed
            if account_role
            else bool(profile.onboarding_completed) if profile else False
        ),
        welcome_email_sent=bool(profile.welcome_email_sent) if profile else False,
        account_role=account_role.account_role if account_role else None,
        profile_completion_status=(
            account_role.profile_completion_status if account_role else "not_started"
        ),
    )
