"""Public and administrative feature-flag API contracts."""
from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class PublicFeatureFlags(BaseModel):
    ats_enabled: bool


class FeatureFlagUpdate(BaseModel):
    enabled: bool


class FeatureFlagOut(BaseModel):
    name: str
    enabled: bool
    updated_at: datetime
