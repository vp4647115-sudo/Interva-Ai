# IntervAi ATS Expansion — Initial Audit

## Scope and audit method

This audit compares the supplied ATS master prompt with the current repository. It inspects the active frontend/backend stack, authentication, persistence, file storage, onboarding, candidate features, API registration, deployment configuration, and test/CI structure. It is an implementation baseline, not a live production penetration test or a deployment verification.

The worktree already contains unrelated, uncommitted launch-audit and security changes. Those files were preserved and are not part of this ATS phase.

## Current architecture

| Area | Current implementation |
|---|---|
| Frontend | Next.js App Router, React, TypeScript, Tailwind |
| Backend | FastAPI modular monolith |
| Authentication | Firebase Authentication; the backend verifies Firebase ID tokens |
| Database | SQLAlchemy async ORM and Alembic; PostgreSQL is required when deployed; SQLite is a local-development fallback |
| User profile | `CandidateProfile`, keyed by Firebase UID in `supabase_user_id` (a legacy column name); candidate onboarding data and completion state are persisted |
| Onboarding | Authenticated API and resumable candidate wizard; education, experience, skills, career preferences, and wizard state already exist |
| File storage | Firebase Cloud Storage configuration and file API exist |
| Email | SMTP-backed email configuration and existing contact/welcome-email flows |
| AI/interviews | Existing interview engine and AI/resume endpoints; must be reused, not duplicated |
| Deployment | Docker Compose for frontend/backend; production database guard; deployment documentation exists |
| Background processing | No worker, queue, or scheduler implementation found. The older `architecture.md` describes Redis/Celery-or-ARQ as a target, not a deployed service. |
| Product organizations/ATS | Additive role, organization, owner-membership, and recruiter-profile models/migrations now exist. Jobs, applications, and recruitment-pipeline features remain absent. |
| Feature flags | PostgreSQL-backed ATS flag is implemented, initialized disabled, admin-MFA-controlled, audited, and fail-closed. |
| Tests/CI | Backend suite and GitHub CI/CodeQL workflows exist. Focused role/migration/auth tests and a production frontend build have been run in this phase; see the checkpoint for results. |
| Performance baseline | No current Lighthouse/PageSpeed results were present. Live URLs and deployment headers were not measured in this phase. |

`architecture.md` is a historical target document and does not describe the active authentication, storage, and deployment architecture accurately in all places. The implementation must follow the running code and the ADR below, not silently migrate the product to Supabase Auth or Cloudflare R2.

## Feature checklist

Status meanings: **PASS** = working foundation exists and should be reused; **PARTIAL** = useful foundation exists but does not meet the ATS requirement; **MISSING** = no implementation found; **BLOCKED** = requires an owner/platform decision or deployment access.

| Feature area | Status | Audit finding |
|---|---|---|
| Preserve existing product, auth, interview engine, and theme | PASS | Existing candidate product and design system are present. New ATS work must extend them. |
| Firebase authentication and server token verification | PASS | `CurrentUser`-protected FastAPI routes and Firebase identity are present. New authorization must remain server-enforced. |
| Candidate profile and onboarding | PARTIAL | Candidate profile and resumable onboarding exist; consent, age/eligibility, contact verification policy, completion checklist, preferences, and extended profile additions are not complete against the new prompt. |
| Candidate dashboard | PARTIAL | Candidate dashboard exists; job marketplace, applications, sharing controls, alerts, and ATS-related areas are not present. |
| Account roles and role-specific routing | PARTIAL | Persisted candidate/recruiter roles, one-time server-side selection, candidate backfill, and role-aware auth/onboarding routing are implemented. Admin is not selectable. Staging migration/RLS validation remains open. |
| Organizations and organization membership | PARTIAL | Organization, owner membership, and recruiter-profile data are persisted. Team invitations, multi-organization workflows, and verified production RLS behavior are not implemented. |
| Recruiter onboarding and verification | PARTIAL | Recruiter onboarding verifies Firebase email and phone, matches company website/domain, and marks mismatches for manual review. SMS provider setup and the admin review process are not yet live. |
| Dynamic ATS feature gate | PASS | PostgreSQL-backed ATS flag, MFA-protected admin API, change audit table, public read endpoint, and fail-closed backend guard are implemented. Recruiter role selection and routes honor the flag. |
| Recruiter dashboard and job management | PARTIAL | The recruiter workspace now includes organization-scoped job drafts, editing, AI-assisted descriptions for human review, publish/close/duplicate/archive transitions, and public listing/detail pages. Company verification gates publishing. Application review, candidate pipeline, admin moderation, and staging RLS validation remain outstanding. |
| Candidate job discovery and applications | PARTIAL | Verified organizations' published IntervAi ATS jobs now have public listing/detail pages. The existing external job search is unchanged; candidate applications and job-to-application workflows are still missing. |
| Pipeline, interviews, invitations, reports, offers | MISSING | No recruiter pipeline or organization-scoped hiring workflow was found. Existing mock-interview functionality is a separate candidate feature and should be reused only where appropriate. |
| Job import, sourcing, integrations | MISSING | No recruiter integration-management or import workflow was found. Third-party APIs require authorized credentials and policy review. |
| AI screening and qualification | MISSING | No evidence-based recruiter screening system was found. Any future scoring must be explainable, job-related, human-reviewed, and must not infer protected attributes or auto-reject candidates. |
| Background queue and scheduler | MISSING / BLOCKED | No worker service, Redis dependency, or scheduler is configured. The deployment provider's support/cost for an additional worker and managed Redis is unknown. |
| Storage strategy for ATS objects | PARTIAL | Firebase Storage is already configured, but ATS object ownership, access policy, retention, and key layout have not been established. |
| Database tenant isolation / RLS | PARTIAL | Additive PostgreSQL RLS policies and transaction-local `app.user_id` context protect new account/org/recruiter tables. Policies are owner-scoped pending membership expansion; actual production DB role and staging policy behavior remain unverified. |
| Notifications and communications | PARTIAL | SMTP and existing messages exist; ATS notifications, templates, delivery queue, user preferences, and audit trail are absent. |
| Billing/plan enforcement | BLOCKED | No verified ATS entitlement or billing implementation was established in this audit. Do not expose plan limits or accept payment without a separately verified payment system and owner decision. |
| Analytics/error monitoring | PARTIAL | Existing web analytics work is separate from ATS observability. No complete ATS funnel, worker, AI-latency, or operational monitoring was verified. |
| Privacy, fairness, and data lifecycle | PARTIAL | Existing candidate data and account deletion surfaces are present, but ATS consent records, sharing access logs, retention, export/deletion across new entities, and recruiter data boundaries must be designed before launch. |
| Automated ATS acceptance coverage | PARTIAL | Role contracts and migration backfill/rollback have focused tests. PostgreSQL RLS, production Firebase SMS, tenant-shared access, publishing, applications, pipeline, and AI-governance tests remain outstanding with those features. |

## Detailed audit of the 16 requested ATS capabilities

This is a repository-level audit of the implemented code paths, not a claim that external providers or production credentials were exercised. **PASS** means the requested capability is present as described; **FIX** means related code exists but does not yet satisfy the ATS requirement or has a concrete defect; **MISSING** means no implementation was found.

| # | Capability | Status | Verified implementation and gap |
|---|---|---|---|
| 1 | Resume evaluation | FIX | Candidate resume upload and Gemini extraction/feedback exist in `backend/app/api/resume_analysis.py`, `backend/app/ai/resume_analyzer.py`, and `frontend/app/resume/page.tsx`. Analysis is not persisted or associated with a job/application. The fixed-score fallback has been removed; Gemini scoring failures now surface as an API error rather than fabricated feedback. |
| 2 | AI candidate screening | MISSING | No recruiter-side, job-specific resume screening, evidence citations, review workflow, or scorecard is implemented. Existing resume analysis is candidate self-service and is not an applicant screening system. |
| 3 | Personalized interview invitations | MISSING | No ATS invitation model, invitation API, delivery workflow, scheduling, or candidate invitation UI was found. Existing SMTP/email features are not an interview invitation workflow. |
| 4 | AI voice interviews | FIX | Candidate mock interviews support browser speech recognition and speech output, while `backend/app/api/interview_engine.py` stores turn answers and evaluations. Its `/tts` endpoint returns metadata rather than audio. Gemini Live exists separately in communication coaching (`backend/app/api/communication.py` and `frontend/lib/speech/useGeminiLive.ts`), not as an ATS interview/invitation flow. |
| 5 | Interview scoring and feedback | FIX | Candidate practice interviews persist turn-level evaluations and an overall report (`backend/app/api/interview_engine.py`, `backend/app/models/interview.py`). These are self-practice reports, not recruiter-visible evaluations tied to applicants or jobs. Existing confidence-related practice metrics must not be treated as candidate hiring criteria. |
| 6 | Recruiter job posting management | FIX | Organization-owned job CRUD, draft/publish/close/duplicate/archive transitions, public job listing/detail endpoints, and a branded recruiter editor now exist in `backend/app/api/recruiter_jobs.py` and `frontend/app/recruiter/jobs/page.tsx`. Publishing requires a verified company. AI-assisted description drafting uses recruiter input and explicitly requires human review. The feature remains gated and PostgreSQL RLS has not yet been exercised in staging. |
| 7 | Candidate application form | FIX | Recruiters can configure per-job custom questions and required documents, but there is no candidate submission form, resume upload/share consent flow, response validation, or application endpoint yet. |
| 8 | Application collection and management | MISSING | No application records, recruiter application inbox, duplicate-application policy, or recruiter access to candidate submissions was found. Existing resume storage is candidate-owned and not shared with recruiters. |
| 9 | Cheating/integrity detection | MISSING | No consent-based, evidence-based ATS integrity review exists. Existing optional camera analysis is a descriptive candidate-practice feature; it is not cheat detection and must not be repurposed to infer dishonesty or drive automated hiring decisions. |
| 10 | Multilingual interview support | MISSING | No product-level locale selection, multilingual interview flow, localized scoring rubric, or verified language coverage was found. A `languages` field in resume extraction is not multilingual product support. |
| 11 | Language assessment | FIX | The candidate practice report has grammar and fluency rubric fields, but there is no dedicated, calibrated language assessment, proficiency-level output, or applicant/job association. Practice scores are not a validated language certification. |
| 12 | Candidate recommendations | MISSING | No recruiter-facing candidate recommendation or explainable job-to-candidate matching workflow was found. The existing external job search recommends jobs to candidates, which is a different direction and capability. |
| 13 | Candidate evaluation across jobs | MISSING | No cross-job candidate evaluation, organization-scoped candidate profile, or authorized recruiter access to candidate records was found. |
| 14 | Recruitment pipeline/stage tracking | MISSING | No application stage model, stage transition endpoint, recruiter pipeline view, or audit trail for hiring-stage changes was found. |
| 15 | Microsoft Teams integration | MISSING | No Microsoft Graph/Teams OAuth, meeting creation, or Teams integration service/configuration was found. |
| 16 | Google Calendar/Drive/Sheets integration | MISSING | No Google Workspace API/OAuth integration was found. Firebase Google sign-in is authentication only and does not provide Calendar, Drive, or Sheets access. |

### Audit conclusions and concrete risks

- The ATS now includes role selection, recruiter/company onboarding, company verification, a default-off feature flag, and recruiter job management with public verified job pages. It still does **not** include candidate submissions, application review, or the pipeline features represented by some homepage marketing cards.
- Candidate resume analysis, interview practice, Gemini Live communication coaching, and external job search are real adjacent capabilities, but none should be described as recruiter-side ATS screening or hiring automation.
- The fixed-score resume fallback in `backend/app/ai/resume_analyzer.py` and success-shaped placeholder in `/api/resume/improve` were concrete correctness defects: provider failures looked like successful AI output. Both were corrected in the initial safe phase so quota/provider failures produce explicit API errors.
- No production PostgreSQL RLS, SMS provider, email delivery, Gemini Live provider, or Teams/Google OAuth flow was exercised during this code audit. Existing tests cover selected resume validation/extraction helpers, interview score math/auth, jobs request contracts, and role/migration behavior; they do not establish production-provider or tenant-isolation readiness.
- The existing AI interview practice score includes communication, confidence, fluency, and grammar dimensions. Any future recruiter evaluation must use job-related, evidence-based criteria, human review, and candidate notice/consent; it must not use face, emotion, personality, accent, or other protected/proxy attributes to make hiring decisions.

### Prioritized implementation plan for this scope

1. **Correctness and safety gate:** completed removal of the two fabricated AI success fallbacks, with regression tests. Still define candidate notice, consent, data retention/deletion, and AI human-review policy. Preserve the current candidate practice experience.
2. **Recruiter job foundation:** add organization-scoped job drafts and publishing lifecycle behind the ATS flag; enforce membership and tenant boundaries; add recruiter UI in the existing theme.
3. **Candidate application workflow:** public/indexable job details as appropriate, authenticated candidate application, explicit resume sharing/consent, duplicate handling, and candidate-owned application history.
4. **Recruiter application and pipeline:** organization-scoped applicant review, auditable stages, notes/tasks, and candidate status visibility. Validate PostgreSQL RLS with a non-owner/non-BYPASSRLS role in staging before exposing applicant data.
5. **Evidence-grounded AI features:** consented resume ingestion and job-specific scorecards with source evidence, explicit provider failure states, human review, and no auto-rejection/contact. Reuse—not duplicate—the existing resume/interview services where their contracts fit.
6. **Invitations and language/interview capabilities:** only after application consent, notification delivery, and scheduling decisions are defined; distinguish practice features from employer-administered assessments.
7. **Integrity and automation:** add only transparent, consent-based integrity evidence and human review; exclude face/emotion/personality inference. Implement durable queueing, retry/idempotency, audit, pause, and rollback before automated actions.
8. **External integrations:** implement Teams and Google Workspace only with owner-provided OAuth apps, scopes, redirect URLs, and test tenants. Google sign-in is not a substitute.
9. **Launch verification:** run migration/rollback, role/tenant isolation, accessibility, mobile, API, and browser tests; verify providers and production settings in staging; report performance only after measurement.

**Implementation gate:** all ATS APIs remain behind the default-off feature flag. The job-table migration includes forced RLS and explicit owner/public-read policies, and API queries are organization-scoped; these controls have only been exercised locally with SQLite and are not considered production-verified. Keep ATS disabled until the staging application role is confirmed non-owner/non-BYPASSRLS and PostgreSQL isolation tests pass. Candidate application data must not be added or exposed before that gate. Queue selection and Teams/Google OAuth configuration are unresolved; no credentials or provider settings will be invented.

### Safe-phase implementation checkpoint

- Removed the hardcoded resume score/feedback returned when Gemini analysis fails. The candidate resume analysis endpoint now surfaces the existing quota/provider errors rather than presenting invented scores as genuine analysis.
- Removed the resume-section improvement fallback that returned unchanged content with a fabricated optimization success. Quota exhaustion returns HTTP 503; other Gemini failures return HTTP 502.
- Added regression tests for resume scoring propagation and both section-improvement failure statuses.
- Validation: 14 targeted backend tests passed across resume AI failures, resume upload validation, job-search contracts, and interview score/auth behavior. `git diff --check` passed. The Python test-runner integration was unavailable, so the repository virtual-environment pytest executable was used directly.
- No ATS schema, recruiter workflows, candidate sharing, branding, or production database were changed in this safe phase.

### Recruiter job-management phase checkpoint

- Added organization-scoped job records and migration with forced PostgreSQL RLS, owner write/read policy, and public read limited to published jobs from domain/admin-verified organizations.
- Added authenticated recruiter APIs for job create/list/read/edit, publish, close, duplicate, archive, and AI-assisted description drafting. Publishing is blocked for unverified organizations; generated text is a reviewable draft, never auto-saved.
- Added branded recruiter job management UI, custom application-question/document configuration, and public open-position listing/detail routes. Public pages disclose that IntervAi application submission is not enabled yet and link only to the verified organization's website.
- Added public ATS job URLs to the sitemap. No candidate application or candidate resume data is stored or exposed by this phase.
- Validation: 19 focused backend tests passed, including SQLite migration upgrade/downgrade, job lifecycle, public visibility, cross-organization API isolation, recruiter authentication, role/feature flag checks, and AI failure behavior. Frontend TypeScript check and production build passed. SQLite does not validate PostgreSQL RLS.
- The owner confirmed a separate staging environment is available, but this workspace has no separate staging database variable and the configured `DATABASE_URL` was not used. No database migration or production/staging write was run.

## Root risks and dependencies

1. **Production tenant-boundary validation remains a launch blocker.** New recruiter routes are backend role- and flag-gated, and current organization data is owner-scoped. The production DB role and staging PostgreSQL RLS behavior must be verified before storing or exposing candidate ATS data or adding shared team access.
2. **The planned queue is not deployed.** Parsing, AI screening, scheduled publishing, alerts, and email automation cannot be represented as reliable background work until the worker/queue and retry/idempotency model are chosen and deployed.
3. **Account role is not the organization role.** Separate account roles and owner memberships now exist. Shared organization/team access still requires explicit membership-level authorization and non-recursive RLS policies.
4. **Existing candidate data needs a non-destructive migration.** Existing users should remain candidates by migration/backfill; new users must choose candidate or recruiter without losing existing profile, interviews, or subscription state.
5. **Verification and legal policy need real values.** Company verification, candidate consent, age eligibility, data retention, and local employment-law requirements cannot be completed using invented tokens, addresses, company records, or legal copy.
6. **Production claims require live checks.** Queue availability, Postgres connection privileges, Firebase bucket rules, external integrations, and PageSpeed/deployment behavior were not verified from this repository-only audit.

## Implementation plan and phase gates

The order below keeps the existing candidate product available and introduces recruiter functionality incrementally. Each phase has to pass its listed security and functional tests before the next phase begins.

### Phase 0 — Audit and architecture decisions

- Complete the repository baseline and document actual-vs-target architecture.
- Record decisions and unresolved platform dependencies in `ATS_ARCHITECTURE_DECISIONS.md`.
- Do not alter production data or existing candidate behavior.

**Exit:** owners can review the ADR; environment-specific items are explicitly marked, and the next phase can be implemented without replacing existing infrastructure.

### Phase 1 — ATS platform foundation

- Add a database-backed ATS feature flag, default off; fail closed when the flag cannot be read.
- Add a separate persisted account-role record and safe migration/backfill for existing candidates.
- Keep `candidate`, `recruiter`, and non-self-assignable `admin` distinct from organization roles.
- Add server-side role/membership authorization helpers and denial tests before exposing recruiter data.
- Add transaction-local identity context and owner-scoped RLS policies; validate the real runtime role and policies in staging before enabling shared or candidate ATS data.

**Exit:** candidate login and existing candidate access are unchanged; role selection persists across sessions; non-members cannot access protected routes/APIs; a privileged administrator can turn the ATS off without redeployment.

### Phase 2 — Role onboarding and account foundations

- Add role selection and route users to their role-specific onboarding.
- Preserve the existing candidate wizard and implement resumability, verified-contact requirements, consent records, eligibility confirmation, and completion state without collecting unnecessary personal data.
- Add recruiter/company onboarding with Firebase phone OTP, verified-email/domain matching, and a pending-review state for exceptions.
- Preserve invite/job/interview deep-link context through authentication.

**Current implementation:** role selection is persisted and routed; recruiter onboarding stores verified recruiter/company data and provides a themed workspace. Existing candidate onboarding remains unchanged. Consent expansion, eligibility confirmation, invitation deep links, and a real manual company-review workflow remain open.

**Exit:** role selection is required and server-persisted; users resume incomplete onboarding; candidate data is not re-collected or overwritten; recruiters cannot publish or access real candidate information before verification.

### Phase 3 — Organizations and recruiter workspace

- Add organization, owner membership, recruiter profile, and company-verification data models/migrations.
- Add a recruiter dashboard showing persisted profile and verification data without fabricated jobs or candidate counts.
- Add backend role guards and owner-scoped RLS policies; verify PostgreSQL role and policy behavior in staging.

**Current gap:** team/invite roles, shared organization membership, cross-organization PostgreSQL tests, and admin company review are not implemented. Recruiter job records are organization-scoped in code, but PostgreSQL RLS and public-read policies have not been tested with the staging runtime role.

**Exit:** a recruiter can access only organizations where they hold an active membership; every displayed count comes from scoped records; unverified organizations see sandbox/draft-only behavior.

### Phase 4 — Jobs and candidate applications

- Build recruiter job CRUD, draft/publish/close/archive transitions, screening questions, job moderation, and public canonical job pages.
- Build candidate search, save, apply, draft, duplicate prevention, application history, and candidate-safe status updates.
- Ensure job links return a logged-out user to the exact job/application context.

**Current implementation:** recruiter job drafts, edit, publish, close, duplicate, archive, AI-assisted descriptions for human review, custom application-question configuration, public verified job pages, and sitemap entries are implemented behind the ATS feature gate. Candidate application submission, moderation, and staging PostgreSQL RLS verification remain open.

**Exit:** authorized recruiters can manage jobs; publication is gated; candidates can apply once according to business rules and only view their own applications.

### Phase 5 — Recruitment pipeline and communications

- Implement pipeline stages, tasks, invitations, scheduling, human approval, candidate notifications, and communication preferences.
- Choose and deploy the queue/scheduler before adding durable asynchronous work; use idempotent jobs and retry/dead-letter reporting.

**Exit:** state changes are auditable; all outgoing actions have a human-approved trigger or configured rule; duplicate delivery and unauthorized access are tested.

### Phase 6 — Resume ingestion, AI screening, interviews, reports

- Reuse existing file storage, parsing, and interview engine after ownership/consent boundaries are established.
- Add candidate-controlled sharing, evidence-linked criteria, job-specific scorecards, human review, and explicit explanations.
- Prohibit protected-attribute inference, automatic rejection/hiring/contact, facial/emotion/personality analysis, and unreviewed consequential decisions.

**Exit:** AI output is schema-validated, grounded in job-related evidence, visible to authorized humans, and regression-tested; candidate data sharing and deletion are verified end to end.

### Phase 7 — Integrations, automation, analytics, and operations

- Add authorized CSV/spreadsheet and official API integrations with explicit permissions and import previews.
- Add automation rules with simulation, test mode, approval controls, audit logs, pause/rollback, and idempotency.
- Add ATS analytics, error/AI/queue monitoring, retention/export/deletion, and rate/abuse controls.

**Exit:** each integration is tested against authorized credentials; failures are observable; privacy requests cover all new storage and integrations.

### Phase 8 — Production readiness

- Run unit, API-contract, integration, authorization, accessibility, mobile, performance, and browser end-to-end suites.
- Verify staging migrations, rollback, backups, RLS/runtime DB privileges, storage rules, worker recovery, and feature-flag kill switch.
- Measure live performance before reporting any PageSpeed improvement.

**Exit:** no known tenant-isolation defect; acceptance tests pass in CI; external credentials and verification are supplied by the owner; deployment and incident procedures are documented.

## Current phase checkpoint

- **Changed:** role persistence and candidate backfill; one-time account-role selection; recruiter/company onboarding API and branded UI; verified email/phone checks; domain-match/pending-review status; recruiter dashboard/job management; public job listings; role-aware auth redirects; ATS feature flag; role dependencies; and additive RLS policies for the new tables.
- **Not changed:** existing candidate profile contents, branding, global CSS, or deployed production data. Existing candidate routes now explicitly require the persisted candidate role.
- **Default behavior:** the ATS database flag is initialized disabled. Admin changes require the existing allowlist + verified-email + Firebase MFA gate. Missing flag configuration denies protected ATS access.
- **Operations:** an authorized admin can inspect `GET /api/admin/feature-flags/ats`, change state with `PUT /api/admin/feature-flags/ats` and `{"enabled": false}`, and read the non-sensitive current state from `GET /api/features`. These calls use the existing Firebase bearer-token authentication; the admin API additionally requires MFA.
- **Testing:** full backend suite passed (97 passed, 1 existing Windows asyncio transport warning); role/migration/auth focused tests passed (33 passed), including SQLite migration backfill and downgrade. Frontend TypeScript check and production build passed. SQLite does not exercise PostgreSQL RLS; production PostgreSQL migration/policy behavior was not verified. Full offline generation of all Alembic revisions remains blocked by an older revision that inspects the database in offline mode.
- **Unrelated startup blocker repaired:** the pre-existing modified `resume_analysis.py` had a syntax error because a required auth dependency followed a defaulted upload parameter. Reordered the parameters without changing endpoint behavior so the FastAPI app and backend tests can import.
- **Open/manual:** enable Firebase Phone Authentication SMS in the Firebase console and verify authorized domains/billing; apply migrations in the confirmed staging environment using the non-owner, non-BYPASSRLS runtime role and validate RLS with it; add an admin review workflow for domain-mismatch organizations; decide worker/Redis support before background jobs; implement candidate applications, screening, pipeline, invitations, assessments, and integrations before launch.

## Required owner/deployment actions

1. Apply `alembic upgrade head` to a staging database first, using the intended non-owner, non-BYPASSRLS application role for runtime tests; verify the default-disabled ATS flag and both migration rollback paths before production.
2. Enable Firebase Phone Authentication SMS, confirm Firebase authorized domains and applicable quotas/billing, then test OTP from the deployed site. The code does not enable a Firebase provider or send a real SMS in this repository test suite.
3. Keep the ATS disabled until staging role/RLS and recruiter onboarding checks pass. An MFA-enrolled administrator may enable it through the documented feature-flag API.
4. Build the company-verification admin review flow before treating pending company-domain exceptions as launch-ready.
5. Keep the ATS disabled until the staging migration and PostgreSQL RLS checks pass. The current public job pages explicitly do not accept IntervAi applications; implement and validate the application, pipeline, screening, and interview phases before advertising the product as a complete ATS.
