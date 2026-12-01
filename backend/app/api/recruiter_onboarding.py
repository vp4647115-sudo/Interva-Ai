"""Recruiter and company onboarding endpoints."""
from __future__ import annotations

from datetime import datetime, timezone
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..core.dependencies import RecruiterUser, set_database_user_context
from ..db.session import get_db
from ..models.account import AccountRole, Organization, OrganizationMember, RecruiterProfile
from ..schemas.accounts import RecruiterOnboardingIn, RecruiterOnboardingOut

router = APIRouter(prefix="/api/recruiter/onboarding", tags=["recruiter-onboarding"])


def _host(value: str) -> str:
    host = (urlsplit(value).hostname or "").lower().rstrip(".")
    return host[4:] if host.startswith("www.") else host


def _verified_email_domain(user: dict) -> str:
    email = str(user.get("email") or "").strip().lower()
    return email.rpartition("@")[2] if "@" in email else ""


def _out(
    profile: RecruiterProfile,
    organization: Organization,
    role: AccountRole,
) -> RecruiterOnboardingOut:
    return RecruiterOnboardingOut(
        user_id=profile.user_id,
        organization_id=str(organization.id),
        full_name=profile.full_name,
        official_email=profile.official_email,
        mobile_number=profile.mobile_number,
        mobile_verified=profile.mobile_verified,
        job_title=profile.job_title,
        department=profile.department,
        linkedin_url=profile.linkedin_url,
        work_experience=profile.work_experience,
        company_name=organization.name,
        company_website=organization.website,
        company_email_domain=organization.email_domain,
        company_location=organization.location,
        company_industry=organization.industry,
        company_size=organization.size,
        company_linkedin_url=organization.linkedin_url,
        company_registration_information=organization.registration_information,
        company_verification_status=organization.verification_status,
        onboarding_completed=role.onboarding_completed,
    )


async def _load_profile(
    db: AsyncSession, user_id: str
) -> tuple[RecruiterProfile, Organization, AccountRole] | None:
    profile = await db.scalar(
        select(RecruiterProfile).where(RecruiterProfile.user_id == user_id)
    )
    if profile is None:
        return None
    organization = await db.scalar(
        select(Organization).where(Organization.id == profile.organization_id)
    )
    role = await db.scalar(
        select(AccountRole).where(AccountRole.user_id == user_id)
    )
    if organization is None or role is None:
        raise HTTPException(
            status.HTTP_500_INTERNAL_SERVER_ERROR,
            "Recruiter onboarding data is incomplete. Contact support.",
        )
    return profile, organization, role


@router.get("", response_model=RecruiterOnboardingOut | None)
async def get_recruiter_onboarding(
    user: RecruiterUser,
    db: AsyncSession = Depends(get_db),
) -> RecruiterOnboardingOut | None:
    await set_database_user_context(db, user["id"])
    loaded = await _load_profile(db, user["id"])
    if loaded is None:
        return None
    return _out(*loaded)


@router.put("", response_model=RecruiterOnboardingOut)
async def save_recruiter_onboarding(
    payload: RecruiterOnboardingIn,
    user: RecruiterUser,
    db: AsyncSession = Depends(get_db),
) -> RecruiterOnboardingOut:
    if not user.get("email_verified"):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Verify your account email before completing recruiter onboarding.",
        )
    verified_email = str(user.get("email") or "").strip().lower()
    if str(payload.official_email).strip().lower() != verified_email:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Use the email address verified on your IntervAi account.",
        )
    verified_phone = user.get("claims", {}).get("phone_number")
    if verified_phone != payload.mobile_number:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Verify this mobile number with the SMS code before continuing.",
        )
    await set_database_user_context(db, user["id"])

    existing = await _load_profile(db, user["id"])
    if existing is None:
        email_domain_matches = (
            _verified_email_domain(user) == payload.company_email_domain
        )
        organization = Organization(
            name=payload.company_name,
            website=str(payload.company_website),
            email_domain=payload.company_email_domain,
            location=payload.company_location,
            industry=payload.company_industry,
            size=payload.company_size,
            linkedin_url=str(payload.company_linkedin_url) if payload.company_linkedin_url else None,
            registration_information=payload.company_registration_information,
            created_by=user["id"],
            verification_status="domain_verified" if email_domain_matches else "pending_review",
        )
        db.add(organization)
        await db.flush()
        db.add(
            OrganizationMember(
                organization_id=organization.id,
                user_id=user["id"],
                organization_role="owner",
                status="active",
            )
        )
        profile = RecruiterProfile(
            user_id=user["id"],
            organization_id=organization.id,
            full_name=payload.full_name,
            official_email=str(payload.official_email),
            mobile_number=payload.mobile_number,
            mobile_verified=True,
            job_title=payload.job_title,
            department=payload.department,
            linkedin_url=str(payload.linkedin_url) if payload.linkedin_url else None,
            work_experience=payload.work_experience,
        )
        role = await db.scalar(
            select(AccountRole).where(AccountRole.user_id == user["id"])
        )
        if role is None:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "Choose the recruiter account type before completing onboarding.",
            )
        role.onboarding_completed = True
        role.onboarding_completed_at = datetime.now(timezone.utc)
        role.profile_completion_status = "complete"
        db.add(profile)
        await db.commit()
        return _out(profile, organization, role)

    profile, organization, role = existing
    old_company_values = (
        organization.name,
        organization.website,
        organization.email_domain,
        organization.location,
        organization.industry,
        organization.size,
        organization.linkedin_url,
        organization.registration_information,
    )
    new_company_values = (
        payload.company_name,
        str(payload.company_website),
        payload.company_email_domain,
        payload.company_location,
        payload.company_industry,
        payload.company_size,
        str(payload.company_linkedin_url) if payload.company_linkedin_url else None,
        payload.company_registration_information,
    )
    if old_company_values != new_company_values:
        domain_matches = _verified_email_domain(user) == payload.company_email_domain
        organization.verification_status = (
            "domain_verified" if domain_matches else "pending_review"
        )

    organization.name = payload.company_name
    organization.website = str(payload.company_website)
    organization.email_domain = payload.company_email_domain
    organization.location = payload.company_location
    organization.industry = payload.company_industry
    organization.size = payload.company_size
    organization.linkedin_url = (
        str(payload.company_linkedin_url) if payload.company_linkedin_url else None
    )
    organization.registration_information = payload.company_registration_information
    profile.full_name = payload.full_name
    profile.official_email = str(payload.official_email)
    profile.mobile_number = payload.mobile_number
    profile.mobile_verified = True
    profile.job_title = payload.job_title
    profile.department = payload.department
    profile.linkedin_url = str(payload.linkedin_url) if payload.linkedin_url else None
    profile.work_experience = payload.work_experience
    role.onboarding_completed = True
    role.onboarding_completed_at = role.onboarding_completed_at or datetime.now(timezone.utc)
    role.profile_completion_status = "complete"
    await db.commit()
    return _out(profile, organization, role)
