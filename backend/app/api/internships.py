"""Student internship discovery and candidate-owned application actions."""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import String, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from ..core.dependencies import AdminUser, CandidateUser, OptionalUser, RecruiterUser, set_database_user_context
from ..db.session import get_db
from ..models.internship import (
    Internship,
    InternshipApplication,
    InternshipCompany,
    SavedInternship,
)
from ..models.account import OrganizationMember
from ..models.onboarding import CareerPreference, Skill
from ..models.phase3 import Resume
from ..models.profile import CandidateProfile
from .recruiter_jobs import _recruiter_organization
from ..schemas.internships import (
    InternshipApplicationIn,
    InternshipApplicationOut,
    InternshipCompanyOut,
    InternshipOut,
    InternshipManagementIn,
    InternshipManagementOut,
    InternshipApplicationStatusIn,
    RecruiterApplicationOut,
    InternshipPageOut,
)

router = APIRouter(prefix="/api/internships", tags=["internships"])
recruiter_router = APIRouter(prefix="/api/recruiter/internships", tags=["recruiter-internships"])
admin_router = APIRouter(prefix="/api/admin/internships", tags=["admin-internships"])


async def _student_context(db: AsyncSession, user_id: str) -> tuple[set[str], str, str]:
    skills = set(
        (await db.scalars(select(Skill.name).where(Skill.user_id == user_id))).all()
    )
    profile = await db.scalar(
        select(CandidateProfile).where(CandidateProfile.supabase_user_id == user_id)
    )
    preferences = await db.scalar(
        select(CareerPreference).where(CareerPreference.user_id == user_id)
    )
    target_roles = preferences.target_roles if preferences else ""
    location = profile.location if profile and profile.location else ""
    return {skill.casefold() for skill in skills}, target_roles.casefold(), location.casefold()


def _match(internship: Internship, skills: set[str], roles: str, location: str) -> tuple[int, list[str], list[str]]:
    required = internship.skills or []
    matched = [skill for skill in required if skill.casefold() in skills]
    missing = [skill for skill in required if skill.casefold() not in skills]
    skill_score = len(matched) / len(required) if required else 0.5
    role_score = float(internship.domain.casefold() in roles or internship.title.casefold() in roles)
    preference_score = float(
        internship.work_mode == "remote"
        or not location
        or location in internship.location.casefold()
    )
    score = round((skill_score * 0.6 + role_score * 0.2 + 0.1 + preference_score * 0.1) * 100)
    return score, matched, missing


def _listing(
    internship: Internship,
    company: InternshipCompany,
    *,
    skills: set[str] | None = None,
    roles: str = "",
    location: str = "",
    saved: bool = False,
) -> InternshipOut:
    score, matched, missing = _match(internship, skills or set(), roles, location)
    return InternshipOut(
        id=str(internship.id),
        company=InternshipCompanyOut(
            name=company.name,
            logo_url=company.logo_url,
            website=company.website,
            about=company.about,
            location=company.location,
            verified=company.verified,
        ),
        title=internship.title,
        description=internship.description,
        responsibilities=internship.responsibilities or [],
        requirements=internship.requirements or [],
        skills=internship.skills or [],
        domain=internship.domain,
        work_mode=internship.work_mode,
        internship_type=internship.internship_type,
        experience_level=internship.experience_level,
        location=internship.location,
        duration_months=internship.duration_months,
        stipend_min=internship.stipend_min,
        stipend_max=internship.stipend_max,
        is_paid=internship.is_paid,
        openings=internship.openings,
        deadline=internship.deadline,
        posted_at=internship.posted_at,
        eligibility=internship.eligibility or {},
        screening_questions=internship.screening_questions or [],
        perks=internship.perks or [],
        selection_process=internship.selection_process or [],
        match_score=score,
        matched_skills=matched,
        missing_skills=missing,
        is_saved=saved,
    )


async def _load_listing(
    db: AsyncSession,
    internship_id: UUID,
    *,
    skills: set[str] | None = None,
    roles: str = "",
    location: str = "",
    student_id: str | None = None,
) -> InternshipOut:
    row = (
        await db.execute(
            select(Internship, InternshipCompany)
            .join(InternshipCompany, InternshipCompany.id == Internship.company_id)
            .where(Internship.id == internship_id, Internship.status == "active")
        )
    ).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Internship not found.")
    saved = False
    if student_id:
        saved = bool(
            await db.scalar(
                select(SavedInternship.id).where(
                    SavedInternship.student_id == student_id,
                    SavedInternship.internship_id == internship_id,
                )
            )
        )
    return _listing(
        row[0], row[1], skills=skills, roles=roles, location=location, saved=saved
    )


@router.get("", response_model=InternshipPageOut)
async def list_internships(
    user: OptionalUser,
    db: AsyncSession = Depends(get_db),
    search: str | None = Query(default=None, max_length=120),
    domain: str | None = Query(default=None, max_length=80),
    work_mode: str | None = Query(default=None, pattern="^(remote|onsite|hybrid)$"),
    internship_type: str | None = Query(default=None, pattern="^(full_time|part_time)$"),
    location: str | None = Query(default=None, max_length=120),
    duration_months: int | None = Query(default=None, ge=1, le=24),
    experience_level: str | None = Query(default=None, pattern="^(beginner|intermediate)$"),
    min_stipend: int | None = Query(default=None, ge=0, le=1000000),
    eligible_student: bool = False,
    paid: bool | None = None,
    posted_within_days: int | None = Query(default=None, ge=1, le=365),
    sort: str = Query(default="best_match", pattern="^(best_match|newest|stipend|deadline)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
) -> InternshipPageOut:
    statement = (
        select(Internship, InternshipCompany)
        .join(InternshipCompany, InternshipCompany.id == Internship.company_id)
        .where(Internship.status == "active")
    )
    if search:
        term = f"%{search.strip()}%"
        statement = statement.where(
            or_(
                Internship.title.ilike(term),
                Internship.description.ilike(term),
                Internship.domain.ilike(term),
                InternshipCompany.name.ilike(term),
                Internship.skills.cast(String).ilike(term),
            )
        )
    if domain:
        statement = statement.where(Internship.domain.ilike(f"%{domain}%"))
    if work_mode:
        statement = statement.where(Internship.work_mode == work_mode)
    if internship_type:
        statement = statement.where(Internship.internship_type == internship_type)
    if location:
        statement = statement.where(Internship.location.ilike(f"%{location}%"))
    if duration_months:
        if duration_months == 2:
            statement = statement.where(Internship.duration_months <= 2)
        else:
            statement = statement.where(Internship.duration_months == duration_months)
    if experience_level:
        statement = statement.where(Internship.experience_level == experience_level)
    if min_stipend:
        statement = statement.where(Internship.stipend_max >= min_stipend)
    if paid is not None:
        statement = statement.where(Internship.is_paid == paid)
    if posted_within_days:
        posted_after = datetime.now(timezone.utc).timestamp() - posted_within_days * 86400
        statement = statement.where(
            Internship.posted_at >= datetime.fromtimestamp(posted_after, timezone.utc)
        )
    if sort == "newest":
        statement = statement.order_by(Internship.posted_at.desc())
    elif sort == "stipend":
        statement = statement.order_by(Internship.stipend_max.desc().nullslast())
    elif sort == "deadline":
        statement = statement.order_by(Internship.deadline.asc().nullslast())
    else:
        statement = statement.order_by(Internship.posted_at.desc())

    rows = (await db.execute(statement)).all()
    skills: set[str] = set()
    roles = ""
    student_location = ""
    saved_ids: set[UUID] = set()
    if user:
        await set_database_user_context(db, user["id"])
        skills, roles, student_location = await _student_context(db, user["id"])
        saved_ids = set(
            (await db.scalars(
                select(SavedInternship.internship_id).where(
                    SavedInternship.student_id == user["id"]
                )
            )).all()
        )
    listings = [
        _listing(
            internship,
            company,
            skills=skills,
            roles=roles,
            location=student_location,
            saved=internship.id in saved_ids,
        )
        for internship, company in rows
        if not eligible_student
        or (
            internship.eligibility
            and (
                "diploma" in internship.eligibility.get("years", [])
                or any(str(year) in internship.eligibility.get("years", []) for year in range(1, 5))
            )
        )
    ]
    if sort == "best_match":
        listings.sort(key=lambda listing: (listing.match_score, listing.posted_at), reverse=True)
    total = len(listings)
    start = (page - 1) * page_size
    return InternshipPageOut(
        items=listings[start : start + page_size],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{internship_id}", response_model=InternshipOut)
async def get_internship(
    internship_id: UUID,
    user: OptionalUser,
    db: AsyncSession = Depends(get_db),
) -> InternshipOut:
    skills: set[str] = set()
    roles = ""
    location = ""
    student_id = None
    if user:
        student_id = user["id"]
        await set_database_user_context(db, student_id)
        skills, roles, location = await _student_context(db, student_id)
    return await _load_listing(
        db, internship_id, skills=skills, roles=roles, location=location, student_id=student_id
    )


@router.get("/saved/list", response_model=list[InternshipOut])
async def get_saved_internships(
    user: CandidateUser, db: AsyncSession = Depends(get_db)
) -> list[InternshipOut]:
    skills, roles, location = await _student_context(db, user["id"])
    rows = await db.execute(
        select(Internship, InternshipCompany)
        .join(SavedInternship, SavedInternship.internship_id == Internship.id)
        .join(InternshipCompany, InternshipCompany.id == Internship.company_id)
        .where(SavedInternship.student_id == user["id"], Internship.status == "active")
        .order_by(SavedInternship.created_at.desc())
    )
    return [
        _listing(internship, company, skills=skills, roles=roles, location=location, saved=True)
        for internship, company in rows
    ]


@router.post("/{internship_id}/saved", status_code=status.HTTP_204_NO_CONTENT)
async def save_internship(
    internship_id: UUID,
    user: CandidateUser,
    db: AsyncSession = Depends(get_db),
) -> None:
    await _load_listing(db, internship_id)
    saved = await db.scalar(
        select(SavedInternship).where(
            SavedInternship.student_id == user["id"],
            SavedInternship.internship_id == internship_id,
        )
    )
    if saved is None:
        db.add(SavedInternship(student_id=user["id"], internship_id=internship_id))
        await db.commit()


@router.delete("/{internship_id}/saved", status_code=status.HTTP_204_NO_CONTENT)
async def unsave_internship(
    internship_id: UUID,
    user: CandidateUser,
    db: AsyncSession = Depends(get_db),
) -> None:
    saved = await db.scalar(
        select(SavedInternship).where(
            SavedInternship.student_id == user["id"],
            SavedInternship.internship_id == internship_id,
        )
    )
    if saved:
        await db.delete(saved)
        await db.commit()


def _application_output(
    application: InternshipApplication, listing: InternshipOut
) -> InternshipApplicationOut:
    return InternshipApplicationOut(
        id=str(application.id),
        internship=listing,
        status=application.status,
        applied_at=application.applied_at,
        updated_at=application.updated_at,
        status_history=application.status_history or [],
    )


@router.post(
    "/{internship_id}/applications",
    response_model=InternshipApplicationOut,
    status_code=status.HTTP_201_CREATED,
)
async def apply_to_internship(
    internship_id: UUID,
    payload: InternshipApplicationIn,
    user: CandidateUser,
    db: AsyncSession = Depends(get_db),
) -> InternshipApplicationOut:
    listing = await _load_listing(db, internship_id, student_id=user["id"])
    existing = await db.scalar(
        select(InternshipApplication).where(
            InternshipApplication.student_id == user["id"],
            InternshipApplication.internship_id == internship_id,
        )
    )
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, "You have already applied to this internship.")
    if payload.resume_id:
        try:
            resume_uuid = UUID(payload.resume_id)
        except ValueError as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Invalid resume selection.") from exc
        resume = await db.scalar(
            select(Resume).where(Resume.id == resume_uuid, Resume.user_id == user["id"])
        )
        if resume is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Selected resume was not found.")
    else:
        resume_uuid = None
    company_id = await db.scalar(
        select(Internship.company_id).where(Internship.id == internship_id)
    )
    if company_id is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Internship not found.")
    application = InternshipApplication(
        internship_id=internship_id,
        company_id=company_id,
        student_id=user["id"],
        resume_id=resume_uuid,
        cover_note=payload.cover_note,
        answers=payload.answers,
        status="applied",
        status_history=[{"status": "applied", "at": datetime.now(timezone.utc).isoformat()}],
    )
    db.add(application)
    try:
        await db.commit()
        await db.refresh(application)
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "You have already applied to this internship.") from exc
    return _application_output(application, listing)


@router.get("/applications/mine", response_model=list[InternshipApplicationOut])
async def get_my_applications(
    user: CandidateUser, db: AsyncSession = Depends(get_db)
) -> list[InternshipApplicationOut]:
    rows = await db.execute(
        select(InternshipApplication, Internship, InternshipCompany)
        .join(Internship, Internship.id == InternshipApplication.internship_id)
        .join(InternshipCompany, InternshipCompany.id == Internship.company_id)
        .where(InternshipApplication.student_id == user["id"])
        .order_by(InternshipApplication.applied_at.desc())
    )
    skills, roles, location = await _student_context(db, user["id"])
    return [
        _application_output(
            application,
            _listing(internship, company, skills=skills, roles=roles, location=location),
        )
        for application, internship, company in rows
    ]


@router.patch("/applications/{application_id}/withdraw", response_model=InternshipApplicationOut)
async def withdraw_application(
    application_id: UUID,
    user: CandidateUser,
    db: AsyncSession = Depends(get_db),
) -> InternshipApplicationOut:
    application = await db.scalar(
        select(InternshipApplication).where(
            InternshipApplication.id == application_id,
            InternshipApplication.student_id == user["id"],
        )
    )
    if application is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found.")
    if application.status in {"offered", "rejected", "withdrawn"}:
        raise HTTPException(status.HTTP_409_CONFLICT, "This application can no longer be withdrawn.")
    now = datetime.now(timezone.utc)
    application.status = "withdrawn"
    application.updated_at = now
    application.status_history = [
        *(application.status_history or []),
        {"status": "withdrawn", "at": now.isoformat()},
    ]
    await db.commit()
    row = (
        await db.execute(
            select(Internship, InternshipCompany)
            .join(InternshipCompany, InternshipCompany.id == Internship.company_id)
            .where(Internship.id == application.internship_id)
        )
    ).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Internship not found.")
    listing = _listing(row[0], row[1])
    return _application_output(application, listing)


def _management_output(
    internship: Internship, company: InternshipCompany
) -> InternshipManagementOut:
    listing = _listing(internship, company)
    return InternshipManagementOut(**listing.model_dump(), status=internship.status)


async def _recruiter_company(db: AsyncSession, user_id: str) -> InternshipCompany:
    organization, _ = await _recruiter_organization(db, user_id)
    company = await db.scalar(
        select(InternshipCompany).where(
            InternshipCompany.organization_id == organization.id
        )
    )
    if company is None:
        company = InternshipCompany(
            organization_id=organization.id,
            name=organization.name,
            website=organization.website,
            location=organization.location,
            verified=organization.verification_status in ("domain_verified", "admin_verified"),
        )
        db.add(company)
        await db.flush()
    return company


@recruiter_router.get("", response_model=list[InternshipManagementOut])
async def list_recruiter_internships(
    user: RecruiterUser, db: AsyncSession = Depends(get_db)
) -> list[InternshipManagementOut]:
    company = await _recruiter_company(db, user["id"])
    internships = await db.scalars(
        select(Internship)
        .where(Internship.company_id == company.id)
        .order_by(Internship.posted_at.desc())
    )
    await db.commit()
    return [_management_output(internship, company) for internship in internships]


@recruiter_router.post(
    "", response_model=InternshipManagementOut, status_code=status.HTTP_201_CREATED
)
async def create_recruiter_internship(
    payload: InternshipManagementIn,
    user: RecruiterUser,
    db: AsyncSession = Depends(get_db),
) -> InternshipManagementOut:
    company = await _recruiter_company(db, user["id"])
    internship = Internship(
        company_id=company.id,
        status="pending",
        **payload.model_dump(mode="python"),
    )
    db.add(internship)
    await db.commit()
    await db.refresh(internship)
    return _management_output(internship, company)


@recruiter_router.put("/{internship_id}", response_model=InternshipManagementOut)
async def update_recruiter_internship(
    internship_id: UUID,
    payload: InternshipManagementIn,
    user: RecruiterUser,
    db: AsyncSession = Depends(get_db),
) -> InternshipManagementOut:
    company = await _recruiter_company(db, user["id"])
    internship = await db.scalar(
        select(Internship).where(
            Internship.id == internship_id,
            Internship.company_id == company.id,
        )
    )
    if internship is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Internship not found.")
    internship_data = payload.model_dump(mode="python")
    for field, value in internship_data.items():
        setattr(internship, field, value)
    internship.status = "pending"
    await db.commit()
    await db.refresh(internship)
    return _management_output(internship, company)


@recruiter_router.patch("/{internship_id}/close", response_model=InternshipManagementOut)
async def close_recruiter_internship(
    internship_id: UUID,
    user: RecruiterUser,
    db: AsyncSession = Depends(get_db),
) -> InternshipManagementOut:
    company = await _recruiter_company(db, user["id"])
    internship = await db.scalar(
        select(Internship).where(
            Internship.id == internship_id,
            Internship.company_id == company.id,
        )
    )
    if internship is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Internship not found.")
    if internship.status == "closed":
        raise HTTPException(status.HTTP_409_CONFLICT, "Internship is already closed.")
    internship.status = "closed"
    await db.commit()
    await db.refresh(internship)
    return _management_output(internship, company)


@recruiter_router.get("/applications", response_model=list[RecruiterApplicationOut])
async def list_recruiter_applications(
    user: RecruiterUser, db: AsyncSession = Depends(get_db)
) -> list[RecruiterApplicationOut]:
    company = await _recruiter_company(db, user["id"])
    rows = await db.execute(
        select(InternshipApplication, Internship, CandidateProfile)
        .join(Internship, Internship.id == InternshipApplication.internship_id)
        .outerjoin(
            CandidateProfile,
            CandidateProfile.supabase_user_id == InternshipApplication.student_id,
        )
        .where(InternshipApplication.company_id == company.id)
        .order_by(InternshipApplication.applied_at.desc())
    )
    return [
        RecruiterApplicationOut(
            id=str(application.id),
            internship_title=internship.title,
            student_name=profile.full_name if profile else None,
            student_email=profile.email if profile else None,
            student_phone=profile.phone if profile else None,
            resume_id=str(application.resume_id) if application.resume_id else None,
            cover_note=application.cover_note,
            answers=application.answers or {},
            status=application.status,
            applied_at=application.applied_at,
            status_history=application.status_history or [],
        )
        for application, internship, profile in rows
    ]


@recruiter_router.patch(
    "/applications/{application_id}/status", response_model=RecruiterApplicationOut
)
async def update_recruiter_application_status(
    application_id: UUID,
    payload: InternshipApplicationStatusIn,
    user: RecruiterUser,
    db: AsyncSession = Depends(get_db),
) -> RecruiterApplicationOut:
    company = await _recruiter_company(db, user["id"])
    row = await db.execute(
        select(InternshipApplication, Internship, CandidateProfile)
        .join(Internship, Internship.id == InternshipApplication.internship_id)
        .outerjoin(
            CandidateProfile,
            CandidateProfile.supabase_user_id == InternshipApplication.student_id,
        )
        .where(
            InternshipApplication.id == application_id,
            InternshipApplication.company_id == company.id,
        )
    )
    result = row.first()
    if result is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Application not found.")
    application, internship, profile = result
    if application.status in {"offered", "rejected", "withdrawn"}:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "This application is no longer editable."
        )
    now = datetime.now(timezone.utc)
    application.status = payload.status
    application.updated_at = now
    application.status_history = [
        *(application.status_history or []),
        {"status": payload.status, "at": now.isoformat()},
    ]
    await db.commit()
    return RecruiterApplicationOut(
        id=str(application.id),
        internship_title=internship.title,
        student_name=profile.full_name if profile else None,
        student_email=profile.email if profile else None,
        student_phone=profile.phone if profile else None,
        resume_id=str(application.resume_id) if application.resume_id else None,
        cover_note=application.cover_note,
        answers=application.answers or {},
        status=application.status,
        applied_at=application.applied_at,
        status_history=application.status_history or [],
    )


async def _set_admin_database_context(db: AsyncSession, user_id: str) -> None:
    await set_database_user_context(db, user_id)
    if db.get_bind().dialect.name == "postgresql":
        await db.execute(select(func.set_config("app.user_role", "admin", True)))


@admin_router.get("/pending", response_model=list[InternshipManagementOut])
async def list_pending_internships(
    user: AdminUser, db: AsyncSession = Depends(get_db)
) -> list[InternshipManagementOut]:
    await _set_admin_database_context(db, user["id"])
    rows = await db.execute(
        select(Internship, InternshipCompany)
        .join(InternshipCompany, InternshipCompany.id == Internship.company_id)
        .where(Internship.status == "pending")
        .order_by(Internship.posted_at.asc())
    )
    return [_management_output(internship, company) for internship, company in rows]


@admin_router.post("/{internship_id}/approve", response_model=InternshipManagementOut)
async def approve_internship(
    internship_id: UUID,
    user: AdminUser,
    db: AsyncSession = Depends(get_db),
) -> InternshipManagementOut:
    await _set_admin_database_context(db, user["id"])
    row = (
        await db.execute(
            select(Internship, InternshipCompany)
            .join(InternshipCompany, InternshipCompany.id == Internship.company_id)
            .where(Internship.id == internship_id)
        )
    ).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Internship not found.")
    internship, company = row
    if internship.status != "pending":
        raise HTTPException(status.HTTP_409_CONFLICT, "Only pending internships can be approved.")
    if not company.verified:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "The company must be verified before an internship can be approved.",
        )
    internship.status = "active"
    internship.posted_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(internship)
    return _management_output(internship, company)
