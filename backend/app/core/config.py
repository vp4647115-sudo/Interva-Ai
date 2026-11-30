"""Application settings loaded from environment (.env). Secrets never live in code."""
from __future__ import annotations

import os
from functools import lru_cache
from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_database_url(value: str) -> str:
    """Adapt common hosted PostgreSQL URLs for SQLAlchemy's asyncpg driver."""
    if value.startswith("postgres://"):
        value = "postgresql+asyncpg://" + value.removeprefix("postgres://")
    elif value.startswith("postgresql://"):
        value = "postgresql+asyncpg://" + value.removeprefix("postgresql://")

    if not value.startswith("postgresql+asyncpg://"):
        return value

    return value


def validate_deployed_database_url(
    database_url: str,
    environment: str,
    *,
    is_vercel: bool,
    is_railway: bool = False,
) -> None:
    """Require persistent PostgreSQL instead of ephemeral SQLite in deployments."""
    production = environment.strip().lower() in {"prod", "production"}
    deployed = production or is_vercel or is_railway
    if not deployed:
        return
    if not database_url.strip():
        raise RuntimeError(
            "DATABASE_URL is missing. Deployed environments require DATABASE_URL "
            "set to a managed PostgreSQL connection URI (SQLite fallback is disabled)."
        )
    if not database_url.lower().startswith("postgresql+asyncpg://"):
        raise RuntimeError(
            "Deployed environments require DATABASE_URL set to a managed "
            "PostgreSQL connection URI. SQLite and the Supabase project/API "
            "URL (https://<project-ref>.supabase.co) are not database URLs."
        )


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="forbid")

    app_name: str = "InterviewAI API"
    environment: str = "development"

    # CORS: comma-separated exact origins, without trailing slashes.
    frontend_origin: str = "http://localhost:3000"
    cors_origins: str = ""

    @property
    def allowed_origins(self) -> list[str]:
        configured = self.cors_origins or self.frontend_origin
        origins = [origin.strip().rstrip("/") for origin in configured.split(",") if origin.strip()]
        # Keep the live frontend reachable even if an older API deployment has
        # not yet received the FRONTEND_ORIGIN environment variable.
        # Keep the deployed frontend explicitly allowed even when an older
        # deployment has stale or missing FRONTEND_ORIGIN configuration.
        production_origins = {
            "https://intervai.vpnpro.in",
            "https://www.intervai.vpnpro.in",
        }
        origins.extend(origin for origin in production_origins if origin not in origins)
        return origins

    # Supabase (legacy — retained for storage/DB integration; auth now via Firebase)
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    # Firebase Auth
    firebase_project_id: str = "interv-ai-880ac"
    # Either paste the full service-account JSON into FIREBASE_SERVICE_ACCOUNT_JSON,
    # or point GOOGLE_APPLICATION_CREDENTIALS_PATH at the downloaded JSON file.
    firebase_service_account_json: str = ""
    google_application_credentials_path: str = ""

    # Firebase Cloud Storage (user files: resumes, images). Uses the same
    # service-account credentials as Auth — no separate API key required.
    firebase_storage_bucket: str = ""

    # Admin allowlist (seeded via env until admin CRUD exists)
    admin_emails: str = ""

    # Database (SQLite fallback is only allowed in local development)
    database_url: str = ""
    mongodb_url: str = "mongodb://localhost:27017"
    mongodb_db_name: str = "interviai"

    @field_validator("database_url", mode="before")
    @classmethod
    def _normalize_database_url(cls, value: str | None) -> str:
        if value is None:
            return ""
        return normalize_database_url(value.strip())

    @model_validator(mode="after")
    def _resolve_database_url(self) -> Settings:
        is_vercel = bool(os.getenv("VERCEL"))
        is_railway = any(
            os.getenv(name)
            for name in (
                "RAILWAY_ENVIRONMENT_NAME",
                "RAILWAY_PROJECT_ID",
                "RAILWAY_SERVICE_ID",
            )
        )
        if not self.database_url.strip():
            validate_deployed_database_url(
                "",
                self.environment,
                is_vercel=is_vercel,
                is_railway=is_railway,
            )
            self.database_url = "sqlite+aiosqlite:///./interviai.db"
        else:
            validate_deployed_database_url(
                self.database_url,
                self.environment,
                is_vercel=is_vercel,
                is_railway=is_railway,
            )
        return self

    # Gemini AI (server-only; never expose to the frontend)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.8-flash"

    @field_validator("gemini_model", mode="before")
    @classmethod
    def _default_gemini_model(cls, value: str | None) -> str:
        # An empty GEMINI_MODEL= in .env overrides Pydantic's field default.
        # Treat it as unspecified so AI calls always use a valid model name.
        return value.strip() if isinstance(value, str) and value.strip() else "gemini-3.8-flash"

    # Theirstack job data (server-only)
    theirstack_api_key: str = ""

    # Outbound email (welcome message after onboarding). The sender identity is
    # ADMIN_EMAIL (falls back to SMTP_USER when unset). For Gmail: create an
    # App Password at https://myaccount.google.com/apppasswords and paste it
    # below.
    smtp_host: str = "smtp.gmail.com"
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    admin_email: str = ""
    contact_email: str = ""
    email_from_name: str = "Interview AI"

    # Public application URL used in email links (never hardcode localhost).
    app_url: str = "https://intervai.vpnpro.in"


@lru_cache
def get_settings() -> Settings:
    return Settings()
