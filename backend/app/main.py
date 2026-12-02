"""FastAPI application entrypoint. Modular monolith — one service (rule.md §1)."""
from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .api.admin_questions import router as admin_questions_router
from .api.account_roles import router as account_roles_router
from .api.ai_tools import router as ai_tools_router
from .api.auth import router as auth_router
from .api.communication import router as communication_router
from .api.contact import router as contact_router
from .api.crud import router as crud_router
from .api.files import router as files_router
from .api.feature_flags import router as feature_flags_router
from .api.interview_engine import router as interview_engine_router
from .api.internships import admin_router as admin_internships_router
from .api.internships import recruiter_router as recruiter_internships_router
from .api.internships import router as internships_router
from .api.jobs import router as jobs_router
from .api.onboarding import router as onboarding_router
from .api.resume_ai import router as resume_ai_router
from .api.resume_analysis import router as resume_analysis_router
from .api.recruiter_onboarding import router as recruiter_onboarding_router
from .api.public_certificates import router as public_certificates_router
from .api.recruiter_jobs import public_router as public_jobs_router
from .api.recruiter_jobs import router as recruiter_jobs_router
from .core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

production = settings.environment.strip().lower() in {"prod", "production"}
app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    docs_url=None if production else "/docs",
    redoc_url=None if production else "/redoc",
    openapi_url=None if production else "/openapi.json",
)

app.include_router(auth_router)
app.include_router(account_roles_router)
app.include_router(recruiter_onboarding_router)
app.include_router(recruiter_jobs_router)
app.include_router(public_jobs_router)
app.include_router(onboarding_router)
app.include_router(public_certificates_router)
app.include_router(crud_router)
app.include_router(admin_questions_router)
app.include_router(ai_tools_router)
app.include_router(communication_router)
app.include_router(contact_router)
app.include_router(jobs_router)
app.include_router(resume_ai_router)
app.include_router(resume_analysis_router)
app.include_router(files_router)
app.include_router(interview_engine_router)
app.include_router(internships_router)
app.include_router(recruiter_internships_router)
app.include_router(admin_internships_router)
app.include_router(feature_flags_router)


@app.get("/")
async def root() -> dict[str, str]:
    payload = {"status": "ok", "service": settings.app_name}
    if not production:
        payload["docs"] = "/docs"
    return payload


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Return unhandled errors as JSON *inside* the middleware stack.

    Without this, an unhandled exception propagates to Starlette's
    ServerErrorMiddleware, which sits OUTSIDE CORSMiddleware — the resulting
    plain 500 carries no Access-Control-Allow-Origin header and the browser
    reports it as a CORS failure, hiding the real server-side error.
    """
    logger.exception("Unhandled error while serving %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


# Keep CORS outside Starlette's error middleware so even uncaught 500 responses
# carry the headers browsers need to expose the actual API response.
# Register CORS last so it wraps the entire application, including error responses.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    # Keep both hosted and local origins covered. This is intentionally not
    # conditional on ENVIRONMENT because a stale/missing deployment variable
    # must not turn every browser request into an opaque CORS failure.
    allow_origin_regex=(
        r"^(https://(www\.)?intervai\.vpnpro\.in|https?://(localhost|127\.0\.0\.1)(:\d+)?)$"
    ),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    # Firebase and browser clients may add preflighted headers beyond the
    # core auth/content headers. Starlette reflects requested headers when
    # credentials are enabled, so accepting all requested headers avoids a
    # deployment-only preflight failure without exposing another origin.
    allow_headers=["*"],
    expose_headers=["Content-Type"],
    max_age=86400,
)
