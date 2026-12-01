"""SQLAlchemy models — imported so Alembic autogenerate sees all tables.

Explicit __all__ declares these as intentional public re-exports so linters
know they are used (imported for their side-effects of registering table
metadata with Base), without needing suppress comments.
"""
from .communication import CommunicationSession
from .account import AccountRole, Organization, OrganizationMember, RecruiterProfile
from .interview import InterviewReport, InterviewTurn
from .ats import ATSJob
from .feature_flag import FeatureFlag, FeatureFlagAudit
from .onboarding import (
    CareerPreference,
    Certificate,
    Education,
    Experience,
    Language,
    OnboardingState,
    Skill,
)
from .phase3 import InterviewSession, QuestionBankEntry, Resume
from .profile import CandidateProfile

__all__ = [
    "CommunicationSession",
    "CareerPreference",
    "Certificate",
    "Education",
    "Experience",
    "Language",
    "OnboardingState",
    "Skill",
    "InterviewSession",
    "QuestionBankEntry",
    "Resume",
    "CandidateProfile",
    "InterviewTurn",
    "InterviewReport",
    "ATSJob",
    "FeatureFlag",
    "FeatureFlagAudit",
    "AccountRole",
    "Organization",
    "OrganizationMember",
    "RecruiterProfile",
]
