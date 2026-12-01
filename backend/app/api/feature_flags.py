"""Runtime feature state and MFA-protected feature controls."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..core.dependencies import AdminUser, require_mfa_enrolled
from ..db.session import get_db
from ..models.feature_flag import FeatureFlag, FeatureFlagAudit
from ..schemas.feature_flags import FeatureFlagOut, FeatureFlagUpdate, PublicFeatureFlags

router = APIRouter(tags=["feature-flags"])
admin_router = APIRouter(
    prefix="/api/admin/feature-flags",
    tags=["admin"],
    dependencies=[Depends(require_mfa_enrolled)],
)


async def _get_ats_flag(db: AsyncSession) -> FeatureFlag:
    flag = await db.scalar(select(FeatureFlag).where(FeatureFlag.name == "ats"))
    if flag is None:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "ATS feature configuration is unavailable.",
        )
    return flag


@router.get("/api/features", response_model=PublicFeatureFlags)
async def get_public_features(db: AsyncSession = Depends(get_db)) -> PublicFeatureFlags:
    flag = await _get_ats_flag(db)
    return PublicFeatureFlags(ats_enabled=flag.enabled)


@admin_router.get("/ats", response_model=FeatureFlagOut)
async def get_ats_feature_flag(
    db: AsyncSession = Depends(get_db),
) -> FeatureFlagOut:
    flag = await _get_ats_flag(db)
    return FeatureFlagOut(name=flag.name, enabled=flag.enabled, updated_at=flag.updated_at)


@admin_router.put("/ats", response_model=FeatureFlagOut)
async def update_ats_feature_flag(
    payload: FeatureFlagUpdate,
    admin: AdminUser = ...,
    db: AsyncSession = Depends(get_db),
) -> FeatureFlagOut:
    flag = await db.scalar(
        select(FeatureFlag)
        .where(FeatureFlag.name == "ats")
        .with_for_update()
    )
    if flag is None:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "ATS feature configuration is unavailable.",
        )

    if flag.enabled != payload.enabled:
        previous_value = flag.enabled
        flag.enabled = payload.enabled
        flag.updated_by = admin["id"]
        db.add(
            FeatureFlagAudit(
                flag_name=flag.name,
                old_enabled=previous_value,
                new_enabled=payload.enabled,
                changed_by=admin["id"],
            )
        )
        await db.commit()

    return FeatureFlagOut(name=flag.name, enabled=flag.enabled, updated_at=flag.updated_at)


router.include_router(admin_router)
