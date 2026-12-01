"""Public, revocable bearer-link access to explicitly shared certificates."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Path, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db.session import get_db
from ..models.onboarding import Certificate
from ..schemas.onboarding import PublicCertificateOut


router = APIRouter(prefix="/api/public-certificates", tags=["public certificates"])


@router.get("/{share_token}", response_model=PublicCertificateOut)
async def get_shared_certificate(
    response: Response,
    share_token: str = Path(min_length=30, max_length=64, pattern=r"^[A-Za-z0-9_-]+$"),
    db: AsyncSession = Depends(get_db),
) -> PublicCertificateOut:
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Robots-Tag"] = "noindex, nofollow"

    row = await db.scalar(
        select(Certificate).where(
            Certificate.share_token == share_token,
            Certificate.link.is_not(None),
        )
    )
    if not row:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "This shared certificate is unavailable.")

    return PublicCertificateOut(
        name=row.name,
        issuer=row.issuer,
        cert_id=row.cert_id,
        link=row.link,
        issue_date=row.issue_date,
        expiration_date=row.expiration_date,
        certificate_type=row.certificate_type,
        verification_status=row.verification_status,
        preview_metadata=row.preview_metadata,
        last_checked_at=row.last_checked_at,
    )
