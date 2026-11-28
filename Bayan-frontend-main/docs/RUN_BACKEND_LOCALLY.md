# Running Bayan Locally

Self-contained guide for the frontend repo. Covers both frontend (this repo) and backend dependencies.

---

## Quick Start

```bash
# 1. Start backend infrastructure (PostgreSQL + Redis)
cd ../backend/Bayan-backend-main
cp .env.example .env           # Set required env vars
docker compose up -d postgres redis
pip install -e ".[dev]"
python scripts/create_all_tables.py
python start_server.py         # API at http://0.0.0.0:8000

# 2. Start frontend (separate terminal)
cd ../../frontend/Bayan-frontend-main
cp .env.example .env.local
# Set NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
pnpm install
pnpm dev                       # App at http://localhost:3000
```

---

## Prerequisites

| Tool | Version | For |
|------|---------|-----|
| Node.js | 20+ | Frontend |
| pnpm | 9+ | Frontend |
| Python | 3.11+ | Backend |
| Docker | 24+ | Backend (PostgreSQL + Redis) |

---

## Frontend Setup

### Environment

Copy `.env.example` → `.env.local` and set:

| Variable | Default | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8000/api/v1` | Backend API URL |
| `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` | — | Telegram bot @username (login button) |

Feature flags (all default `true` except gamification, content-licensing, content-reporting, self-publishing which default to `false`).

### Commands

| Action | Command |
|--------|---------|
| Install | `pnpm install` |
| Dev server | `pnpm dev` |
| Build | `pnpm build` |
| Type check | `npx tsc --noEmit` |
| Lint | `pnpm lint` |
| Unit tests | `pnpm test` |
| Coverage | `pnpm test:coverage` |
| E2E tests | `pnpm test:e2e` |

### Testing

```bash
pnpm test              # vitest run (382+ tests)
pnpm test:coverage     # with coverage report
pnpm test:e2e          # Playwright (12 E2E specs)
pnpm lint              # ESLint
```

---

## Backend Dependencies

The frontend needs the backend API running. The backend is at `backend/Bayan-backend-main/`.

### Required Backend Env Vars

| Variable | Purpose |
|----------|---------|
| `BOT_TOKEN` | Telegram Bot API token |
| `ADMIN_ID` | Telegram user ID of bot admin |
| `DATABASE_URL` | `postgresql+asyncpg://postgres:postgres@localhost:5432/bayan` |
| `JWT_SECRET_KEY` | HMAC secret (>= 32 bytes) |
| `GROQ_API_KEY` | Groq LLM inference key |
| `AUDIT_HMAC_KEY` | Audit log HMAC signing key |

### Backend Commands

```bash
cd ../backend/Bayan-backend-main
pip install -e ".[dev]"
docker compose up -d postgres redis
python scripts/create_all_tables.py
python start_server.py         # API on :8000
```

Also available: `python -m entrypoints.bot_main` (Telegram bot on :8080), `python -m entrypoints.worker_main` (background worker on :9090).

---

## Architecture Overview

```
Frontend (:3000) → API (:8000) → PostgreSQL (:5432) + Redis (:6379)
```

- Frontend is a Next.js App Router app with Zustand state management
- Backend is a FastAPI server with aiogram Telegram bot and background worker
- All three backend processes share the same DB and Redis
- The frontend communicates with the API exclusively via REST + SSE (chat streaming)

---

## Related Documentation

| Document | Location |
|----------|----------|
| API Contract | `docs/API_CONTRACT.md` |
| Error Codes | `docs/ERROR_CODES.md` |
| Frontend Architecture & Contribution | `AGENTS.md` |
| Unified Full-Stack Setup | `../docs/SETUP.md` |
| Backend Project Map | `../backend/Bayan-backend-main/PROJECT_MAP.md` |
| Backend Setup Guide | `../backend/Bayan-backend-main/docs/RUN_BACKEND_LOCALLY.md` |
| Backend ADRs | `../backend/Bayan-backend-main/docs/adr/` |
| Database ERD | `../backend/Bayan-backend-main/docs/erd/DATABASE_ERD.md` |
