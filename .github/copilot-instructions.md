# Workspace Instructions

## Validation and database policy

- Do not run security tests, security audits, database migrations, or full test suites during ordinary code changes.
- Perform security checking and auditing only when the user is pushing or preparing to push changes to GitHub.
- At push time, use the existing GitHub Actions workflow and repository checks for tests and security validation.
- Never switch local execution to SQLite or an ephemeral database.
- Local development and tests that need a database must use the configured Supabase `DATABASE_URL` (or the repository's deployment database configuration), not a local database.
- Do not print, commit, or expose database credentials, service-account JSON, API keys, or private environment variables.
- Do not create or modify database schema unless the user explicitly approves it.
- Preserve existing authentication, authorization, CSP, COOP, and database security behavior.
