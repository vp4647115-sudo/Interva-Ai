"""Recruiter-owned job posting management."""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..ai.gemini_client import GeminiError, GeminiQuotaError, generate_structured
from ..ai.resume_orchestrator import _load_system_rules
from ..core.config import get_settings
from ..core.dependencies import RecruiterUser, require_ats_enabled
from ..db.session import get_db
from ..models.account import Organization, OrganizationMember, RecruiterProfile
from ..models.ats import ATSJob
from ..schemas.ats import (
    GeneratedJobDescription,
    GenerateJobDescriptionIn,
    JobCreate,
    JobOut,
    JobUpdate,
    PublicJobOut,
)

router = APIRouter(prefix="/api/recruiter/jobs", tags=["recruiter-jobs"])
public_router = APIRouter(
    prefix="/api/ats/jobs",
    tags=["public-jobs"],
    dependencies=[Depends(require_ats_enabled)],
)


def _utc_datetime(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


async def _recruiter_organization(
    db: AsyncSession, user_id: str
) -> tuple[Organization, OrganizationMember]:
    profile = await db.scalar(
        select(RecruiterProfile).where(RecruiterProfile.user_id == user_id)
    )
    if profile is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Complete recruiter onboarding first.")

    membership = await db.scalar(
        select(OrganizationMember).where(
            OrganizationMember.organization_id == profile.organization_id,
            OrganizationMember.user_id == user_id,
            OrganizationMember.status == "active",
        )
    )
    if membership is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Active organization membership is required.")

    organization = await db.get(Organization, profile.organization_id)
    if organization is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Recruiter organization is unavailable.")
    return organization, membership


def _job_output(job: ATSJob, organization: Organization) -> JobOut:
    return JobOut(
        **{
            key: value
            for key, value in {
                "title": job.title,
                "department": job.department,
                "description": job.description,
                "responsibilities": job.responsibilities,
                "required_skills": job.required_skills,
                "preferred_skills": job.preferred_skills,
                "experience": job.experience,
                "education": job.education,
                "employment_type": job.employment_type,
                "location": job.location,
                "salary_min": job.salary_min,
                "salary_max": job.salary_max,
                "salary_currency": job.salary_currency,
                "application_deadline": _utc_datetime(job.application_deadline),
                "openings": job.openings,
                "interview_requirements": job.interview_requirements,
                "application_questions": job.application_questions,
                "required_documents": job.required_documents,
            }.items()
        },
        id=str(job.id),
        organization_id=str(job.organization_id),
        company_name=organization.name,
        status=job.status,
        published_at=job.published_at,
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


async def _owned_job(
    db: AsyncSession, organization_id: UUID, job_id: UUID
) -> ATSJob:
    job = await db.scalar(
        select(ATSJob).where(
            ATSJob.id == job_id,
            ATSJob.organization_id == organization_id,
        )
    )
    if job is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found.")
    return job


def _public_job_output(job: ATSJob, organization: Organization) -> PublicJobOut:
    return PublicJobOut(
        title=job.title,
        department=job.department,
        description=job.description,
        responsibilities=job.responsibilities,
        required_skills=job.required_skills,
        preferred_skills=job.preferred_skills,
        experience=job.experience,
        education=job.education,
        employment_type=job.employment_type,
        location=job.location,
        salary_min=job.salary_min,
        salary_max=job.salary_max,
        salary_currency=job.salary_currency,
        application_deadline=_utc_datetime(job.application_deadline),
        openings=job.openings,
        interview_requirements=job.interview_requirements,
        application_questions=job.application_questions,
        required_documents=job.required_documents,
        id=str(job.id),
        company_name=organization.name,
        company_website=organization.website,
        published_at=_utc_datetime(job.published_at),
    )


@public_router.get("", response_model=list[PublicJobOut])
async def list_public_jobs(db: AsyncSession = Depends(get_db)) -> list[PublicJobOut]:
    rows = await db.execute(
        select(ATSJob, Organization)
        .join(Organization, Organization.id == ATSJob.organization_id)
        .where(
            ATSJob.status == "published",
            Organization.verification_status.in_(("domain_verified", "admin_verified")),
        )
        .order_by(ATSJob.published_at.desc())
    )
    return [_public_job_output(job, organization) for job, organization in rows]


@public_router.get("/{job_id}", response_model=PublicJobOut)
async def get_public_job(job_id: UUID, db: AsyncSession = Depends(get_db)) -> PublicJobOut:
    row = await db.execute(
        select(ATSJob, Organization)
        .join(Organization, Organization.id == ATSJob.organization_id)
        .where(
            ATSJob.id == job_id,
            ATSJob.status == "published",
            Organization.verification_status.in_(("domain_verified", "admin_verified")),
        )
    )
    result = row.first()
    if result is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job not found.")
    return _public_job_output(*result)


@router.get("", response_model=list[JobOut])
async def list_recruiter_jobs(
    user: RecruiterUser, db: AsyncSession = Depends(get_db)
) -> list[JobOut]:
    organization, _ = await _recruiter_organization(db, user["id"])
    jobs = await db.scalars(
        select(ATSJob)
        .where(ATSJob.organization_id == organization.id)
        .order_by(ATSJob.updated_at.desc())
    )
    return [_job_output(job, organization) for job in jobs]


@router.post("", response_model=JobOut, status_code=status.HTTP_201_CREATED)
async def create_recruiter_job(
    payload: JobCreate,
    user: RecruiterUser,
    db: AsyncSession = Depends(get_db),
) -> JobOut:
    organization, _ = await _recruiter_organization(db, user["id"])
    job = ATSJob(
        organization_id=organization.id,
        created_by=user["id"],
        **payload.model_dump(mode="python"),
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)
    return _job_output(job, organization)


@router.get("/{job_id}", response_model=JobOut)
async def get_recruiter_job(
    job_id: UUID, user: RecruiterUser, db: AsyncSession = Depends(get_db)
) -> JobOut:
    organization, _ = await _recruiter_organization(db, user["id"])
    job = await _owned_job(db, organization.id, job_id)
    return _job_output(job, organization)


@router.put("/{job_id}", response_model=JobOut)
async def update_recruiter_job(
    job_id: UUID,
    payload: JobUpdate,
    user: RecruiterUser,
    db: AsyncSession = Depends(get_db),
) -> JobOut:
    organization, _ = await _recruiter_organization(db, user["id"])
    job = await _owned_job(db, organization.id, job_id)
    if job.status not in {"draft", "closed"}:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Close a published job before editing it.",
        )
    for key, value in payload.model_dump(mode="python").items():
        if key == "application_questions":
            value = [question.model_dump() for question in payload.application_questions]
        setattr(job, key, value)
    await db.commit()
    await db.refresh(job)
    return _job_output(job, organization)


@router.post("/{job_id}/duplicate", response_model=JobOut, status_code=status.HTTP_201_CREATED)
async def duplicate_recruiter_job(
    job_id: UUID, user: RecruiterUser, db: AsyncSession = Depends(get_db)
) -> JobOut:
    organization, _ = await _recruiter_organization(db, user["id"])
    original = await _owned_job(db, organization.id, job_id)
    fields = {
        column.name: getattr(original, column.name)
        for column in ATSJob.__table__.columns
        if column.name not in {"id", "organization_id", "created_by", "status", "published_at", "created_at", "updated_at"}
    }
    duplicate = ATSJob(
        organization_id=organization.id,
        created_by=user["id"],
        status="draft",
        published_at=None,
        **fields,
    )
    db.add(duplicate)
    await db.commit()
    await db.refresh(duplicate)
    return _job_output(duplicate, organization)


@router.post("/{job_id}/publish", response_model=JobOut)
async def publish_recruiter_job(
    job_id: UUID, user: RecruiterUser, db: AsyncSession = Depends(get_db)
) -> JobOut:
    organization, _ = await _recruiter_organization(db, user["id"])
    job = await _owned_job(db, organization.id, job_id)
    if organization.verification_status not in {"domain_verified", "admin_verified"}:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Company verification is required before publishing jobs.",
        )
    if job.status not in {"draft", "closed"}:
        raise HTTPException(status.HTTP_409_CONFLICT, "Only draft or closed jobs can be published.")
    if job.application_deadline:
        deadline = job.application_deadline
        if deadline.tzinfo is None:
            deadline = deadline.replace(tzinfo=timezone.utc)
        if deadline <= datetime.now(timezone.utc):
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "Application deadline must be in the future.",
            )
    job.status = "published"
    job.published_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(job)
    return _job_output(job, organization)


@router.post("/{job_id}/close", response_model=JobOut)
async def close_recruiter_job(
    job_id: UUID, user: RecruiterUser, db: AsyncSession = Depends(get_db)
) -> JobOut:
    organization, _ = await _recruiter_organization(db, user["id"])
    job = await _owned_job(db, organization.id, job_id)
    if job.status != "published":
        raise HTTPException(status.HTTP_409_CONFLICT, "Only published jobs can be closed.")
    job.status = "closed"
    await db.commit()
    await db.refresh(job)
    return _job_output(job, organization)


@router.post("/{job_id}/archive", response_model=JobOut)
async def archive_recruiter_job(
    job_id: UUID, user: RecruiterUser, db: AsyncSession = Depends(get_db)
) -> JobOut:
    organization, _ = await _recruiter_organization(db, user["id"])
    job = await _owned_job(db, organization.id, job_id)
    if job.status == "published":
        raise HTTPException(status.HTTP_409_CONFLICT, "Close a published job before archiving it.")
    if job.status == "archived":
        raise HTTPException(status.HTTP_409_CONFLICT, "Job is already archived.")
    job.status = "archived"
    await db.commit()
    await db.refresh(job)
    return _job_output(job, organization)


@router.post("/generate-description")
async def generate_job_description(
    payload: GenerateJobDescriptionIn,
    user: RecruiterUser,
    db: AsyncSession = Depends(get_db),
) -> dict[str, object]:
    await _recruiter_organization(db, user["id"])
    if not get_settings().gemini_api_key:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "AI job-description assistance is not configured.")

    prompt = (
        "Draft a job description using only facts and requirements supplied below. "
        "Do not add company facts, benefits, requirements, qualifications, or responsibilities that are not supplied. "
        "Where information is missing, omit it. The recruiter must review the result before saving. "
        "Return a JSON object with a plain-text description and responsibilities array.\n\n"
        f"Recruiter-provided information:\n{payload.model_dump_json()}"
    )
    try:
        generated = await generate_structured(prompt, system=_load_system_rules())
        result = GeneratedJobDescription.model_validate(generated)
    except GeminiQuotaError as exc:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "AI quota is temporarily exhausted.") from exc
    except GeminiError as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "AI job-description assistance is temporarily unavailable.") from exc
    except ValidationError as exc:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "AI returned an invalid job-description response.") from exc

    return {"review_required": True, **result.model_dump()}
