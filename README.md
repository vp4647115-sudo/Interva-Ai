# Interva-Ai
development

## Internship module

Students can discover roles at `/internships`, open a role at `/internships/[id]`,
review bookmarks at `/internships/saved`, and track submissions at
`/internships/applications`. The student navigation and dashboard include an
Internships entry; the profile shortcut in the internship header opens `/profile`.

The backend exposes `GET /api/internships` and `GET /api/internships/{id}` for
active listings, candidate-only `POST`/`DELETE /api/internships/{id}/saved`,
`GET /api/internships/saved/list`, `POST /api/internships/{id}/applications`,
`GET /api/internships/applications/mine`, and candidate-owned withdrawal at
`PATCH /api/internships/applications/{id}/withdraw`. Application records and
saved listings are isolated by candidate ID and PostgreSQL row-level security.
Internship profile matching uses skill overlap, target-role/domain relevance,
student eligibility, and work-mode/location fit.

The `internship_companies`, `internships`, `saved_internships`, and
`internship_applications` tables are created by the Alembic migration
`n2o3p4q5r6s7_student_internships`; it also seeds twelve example student
opportunities. Add or maintain listings by inserting company records and
associated internship records with `status = 'active'`. Listings with any other
status are not shown to students. Apply the migration through the configured
deployment database migration workflow before enabling the module.
