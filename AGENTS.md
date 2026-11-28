# AGENTS.md — Workspace root

This repository contains two applications and an autonomous auditing platform.

```
Bayan-frontend-main/   Next.js 16 + React 19 frontend
Bayan-backend-main/    FastAPI + SQLAlchemy async backend
audit-platform/        Autonomous system auditing platform (agents, scanners, dashboards)
reports/               Generated audit reports (root-level deliverables)
```

## Safety rules (always apply)
- Never delete or overwrite existing application files.
- Never modify the target applications unless the task explicitly asks for it.
- Never use production databases or external production services for testing.
- Never run active/destructive security scans or large stress tests without explicit approval.
- Never print or commit secrets, API keys, passwords, or tokens.
- Never invent test results. Mark untested/blocked items as such.

## Working in the applications
- Backend: work from `Bayan-backend-main/`; verify with `uv run ruff check .`, `uv run ruff format --check .`, `uv run mypy . --exclude migrations/`, and pytest (needs local Postgres + Redis). See `Bayan-backend-main/AGENTS.md`.
- Frontend: work from `Bayan-frontend-main/`; verify with `pnpm lint`, `pnpm test`, `pnpm test:e2e` (Playwright). See `Bayan-frontend-main/README.md`.

## Working in the audit platform
See `audit-platform/AGENTS.md`. Entry points:

```sh
./audit-platform/scripts/start-audit.sh    # bring up monitoring + runtime
./audit-platform/scripts/run-audit.sh      # run the multi-agent audit
./audit-platform/scripts/stop-audit.sh     # tear everything down
```
