# ADR-ATS-001: ATS Platform and Tenant Architecture

- **Status:** Partially implemented; feature flag, account roles, recruiter onboarding, owner-scoped RLS, and role-aware UI are in the worktree. Production PostgreSQL/Firebase configuration still needs staging verification.
- **Date:** 2026-12-01
- **Scope:** Foundations for adding ATS capabilities to the existing IntervAi application.

## Context

The active codebase is a Next.js App Router frontend with a FastAPI modular-monolith backend, Firebase Authentication, SQLAlchemy/Alembic, deployed PostgreSQL, local-development SQLite, and Firebase Cloud Storage. Existing candidate profiles and onboarding already use Firebase UIDs. This phase adds an ATS feature flag, persisted account roles, an owner organization membership, recruiter onboarding, and PostgreSQL RLS policies; job/application workflows, a worker service, Redis, and a scheduler remain absent.

The historical `architecture.md` describes a target using Supabase Auth, Cloudflare R2, Redis, and Celery-or-ARQ. That is not the active application stack. Replacing the functioning auth, database, storage, candidate onboarding, or interview engine would create unnecessary migration risk and violate the ATS prompt's extend-not-replace requirement.

## Decisions

### 1. Application and identity

**Decision:** Extend the existing Next.js + FastAPI application and Firebase Authentication. Firebase proves identity; PostgreSQL remains the source of truth for application roles, organizations, memberships, and ATS authorization.

**Rationale:** It matches the running application and avoids a second identity system. Firebase custom claims alone are insufficient for changing organization membership and multi-organization access without token refresh/staleness concerns.

**Consequences:** Every ATS API must derive the Firebase UID from the verified token and load current role/membership from PostgreSQL. Frontend visibility is UX only, not authorization.

### 2. Account role and organization roles

**Decision:** Keep account role separate from organization membership. The account-level roles are `candidate`, `recruiter`, and `admin`; only `candidate` or `recruiter` can be chosen in onboarding. Organization roles are stored on membership records and include the approved organization-level roles from the product prompt. Existing candidate data remains in its current profile tables.

**Rationale:** One user may belong to multiple organizations. A single role column on `CandidateProfile` cannot express multi-tenant membership and would conflate user type with organization permissions.

**Consequences:** Introduce an account-role record and organization/membership tables through additive Alembic migrations. Backfill existing users as candidates; never make role assignment client-writable without server validation. Admin assignment remains restricted to an existing MFA-protected admin workflow.

### 3. ATS feature gate

**Decision:** Use a server-managed, PostgreSQL-backed ATS enablement flag, defaulting to off. ATS API handlers must enforce the flag. Frontend flag state only controls navigation and presentation. If the flag cannot be read, ATS access fails closed. Do not use only an environment variable because that would require redeployment to disable the feature.

**Rationale:** This meets the no-redeploy kill-switch requirement without adding a third-party feature-flag vendor or an unauthenticated control plane.

**Consequences:** Implemented at `/api/features` and `/api/admin/feature-flags/ats`; changes require the existing MFA-protected admin dependency and are recorded in `feature_flag_audits`. ATS routes must include `require_ats_enabled`; the frontend must never be treated as the security boundary. Do not expose internal admin controls in public configuration.

### 4. Queue and scheduler

**Decision:** Do not add queue/scheduler dependencies in the account-role phase. Before the first durable ATS background workflow, select and deploy a supported worker architecture. The preferred option is ARQ with managed Redis and a dedicated worker service, subject to confirmation that the deployment provider supports it and its operational cost is acceptable. Scheduled work should use the selected worker system rather than an in-process timer.

**Rationale:** The existing architecture document recommends Redis plus Celery/ARQ, but neither a broker nor worker exists in the deployed code. An in-process task or timer would lose work on restart and duplicate execution across web replicas.

**Consequences:** Resume processing, bulk imports, scheduled publishing, notifications, and automation must not be represented as durable background jobs until queue, retry, idempotency, dead-letter, and monitoring behavior are implemented and tested. If managed Redis is unavailable, record a new ADR before choosing a PostgreSQL-backed worker.

### 5. Object storage

**Decision:** Retain Firebase Cloud Storage as the object store. Do not store resumes, reports, interview media, or other blobs in PostgreSQL, and do not introduce a second provider as part of ATS work.

**Rationale:** Firebase Storage is already configured and is the existing file-storage path.

**Consequences:** Before ATS uploads are enabled, audit the current file API and bucket rules; store only object metadata and references in PostgreSQL; validate ownership and organization access server-side; use private objects and short-lived authorized access. Final ATS prefixes and retention rules must be documented with the upload/authorization implementation rather than guessed from the historical R2 layout.

### 6. Tenant isolation and RLS

**Decision:** Every ATS query and mutation must enforce server-side organization membership and ownership checks. Use database foreign keys/unique constraints as an additional boundary. The additive role/organization migration installs and forces PostgreSQL RLS on the new tables, with a transaction-local `app.user_id` context and owner-scoped policies. The policies intentionally do not yet grant shared team members access to organization records. Do not treat production isolation as verified until the production connection role is confirmed non-owner/non-bypass and the policies are exercised in staging.

**Rationale:** The owner confirmed they can configure/confirm a non-owner, non-BYPASSRLS application role and run staging tests. Owner-scoped policies avoid recursive cross-table policy checks while the only current membership workflow is organization ownership. RLS policies are ineffective when the application connects as a role that bypasses them; the migration alone does not establish production safety.

**Consequences:** The migration sets transaction-local identity before protected queries and is tested only against SQLite for schema upgrade/backfill/downgrade. SQLite skips RLS. Before enabling candidate ATS data or shared organization access, verify the deployed role, migrations, transaction model, and policy behavior in staging. Add safe non-recursive policies before implementing team invitations. If RLS cannot be enabled safely, the owner must explicitly approve a documented alternative security boundary; API-only checks are not a silent substitute for the prompt's database-isolation requirement.

### 7. Recruiter phone and company verification

**Decision:** Use Firebase Phone Authentication for one-time SMS verification. Require the recruiter to use the verified Firebase account email and phone. Normalize the submitted company website host and email domain; an exact match to the verified account email domain may set `domain_verified`. Non-matching company domains remain `pending_review`; they are not manually approved by this phase.

**Rationale:** The owner chose Firebase Phone Auth and a verified-domain match with manual administrator review for exceptions.

**Consequences:** The Firebase SMS provider, authorized domains, and any billing/quotas must be enabled and checked by the owner. The UI reports only the API's persisted status. A real administrator review/verification screen is still required; an unmatched domain must not gain job-publishing or candidate-data access.

## Rejected alternatives

- **Replace Firebase Auth with Supabase Auth:** rejected because Firebase is active and replacing auth is unnecessary and high-risk.
- **Use Firebase custom claims as the only ATS authorization store:** rejected because organization membership changes and multi-organization roles need current database-backed checks.
- **Use an environment-only flag:** rejected because production cannot be disabled without redeploying.
- **Run background tasks in FastAPI request handlers or process-local timers:** rejected because work is not durable and behavior becomes unreliable across restarts/replicas.
- **Adopt RLS without checking production DB privileges:** rejected because owner/bypass roles can invalidate the intended isolation.
- **Move files to R2/S3 as a prerequisite:** rejected because Firebase Storage already exists and the migration is unrelated to the first ATS phases.

## Consequences and open verification

1. The owner/deployment operator must confirm whether managed Redis and a separate worker service are available and acceptable before the first background-processing phase.
2. The owner/deployment operator must configure the non-owner/non-BYPASSRLS PostgreSQL runtime role and run the real staging migration/policy tests; SQLite tests cannot verify RLS.
3. The current bucket's access rules, object lifecycle, and upload flow must be inspected before ATS resume or company files are enabled.
4. The feature-flag administrative control must reuse existing MFA-protected admin authorization and must not introduce user-selectable admin roles.
5. Enable and test Firebase Phone Authentication SMS; implement admin review for companies whose verified user email domain does not match the company domain.

## Review trigger

Revisit this ADR before adding background workers, before exposing organization-scoped candidate data, or if the hosting provider cannot support the chosen database/worker controls.
