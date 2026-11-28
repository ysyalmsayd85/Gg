# Environment Inventory

> Generated: 2026-11-28 (Phase 0 — environment discovery)
> Method: live inspection of the running Codespace. No secrets are recorded here.

## 1. Host

| Item | Value |
|---|---|
| Operating system | Ubuntu 24.04.5 LTS (Noble Numbat), kernel 6.8.0-1070-azure |
| Architecture | x86_64 |
| Environment | GitHub Codespaces (containerized Docker host) |
| CPU | 2 vCPU — Intel(R) Xeon(R) Platinum 8370C @ 2.80GHz (1 core / 2 threads) |
| RAM | 7.8 GiB total, ~5.2 GiB available |
| Swap | 0 B (no swap) |
| Disk (`/workspaces`) | 32 G total, 13 G used, 18 G available (42%) |
| Disk (`/tmp`) | 44 G total, 3.6 G used, 39 G available |
| Docker | 29.9.2-2 (daemon reachable, "containerized" / Docker-in-Docker) |
| Docker Compose | v5.6.1 |

## 2. Toolchain

| Tool | Version | Status |
|---|---|---|
| Node.js | v24.22.2 | installed |
| npm | 11.19.1 | installed |
| pnpm | 12.16.1 | installed |
| Python | 3.14.2 | installed |
| pip | 26.2.2 | installed |
| uv | — | **NOT installed** (backend expects it) |
| Git | 2.56.0 | installed |
| OpenCode | 1.19.6 | installed |
| Java | present (`/home/codespace/java/current`) | installed |
| curl / wget / jq / unzip / zip | present | installed |
| Chromium | — | **NOT installed** (Playwright will provide its own) |
| k6 | — | **NOT installed** |
| OWASP ZAP | — | **NOT installed** |
| Prometheus / Grafana / Pyroscope / Loki | — | **NOT installed** |

## 3. OpenCode configuration

- Config file: `~/.config/opencode/opencode.jsonc`
- Current content: only `{"$schema": "https://opencode.ai/config.json"}` — **no MCP servers configured yet**.
- Plugin package: `@opencode-ai/plugin@1.19.6` (matches CLI version).
- Project-level `.opencode/`: not present.
- No existing MCP servers to preserve. Playwright MCP will be added.

## 4. Projects in workspace

### 4.1 `Bayan-frontend-main` — Next.js 16 / React 19
- Framework: Next.js 16.3.3 (App Router), React 19, TypeScript 5.7.3.
- Styling: Tailwind CSS 4, shadcn, base-ui.
- State: Zustand 5.
- Tests: Vitest 4 (unit), Playwright 1.52 (e2e), Lighthouse CI, axe.
- Package manager: pnpm (lockfile present).
- Dev/start: `pnpm dev` (port 3000) / `pnpm build && pnpm start`.
- Pages: 19 `page.tsx` routes (see `reports/routes-inventory.json`).
- Env vars (names only): `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_ENV`, `NEXT_PUBLIC_*_FEATURE_*` flags, Google/Telegram/VAPID public keys.
- Auth: refresh cookie `bayan_refresh`; middleware gates routes (see `docs/03-frontend/routes.md`).

### 4.2 `Bayan-backend-main` — Python FastAPI
- Framework: FastAPI (>=0.110), SQLAlchemy 2 async, Alembic, Pydantic 2.
- Runtime deps: asyncpg (PostgreSQL), redis, aiogram (Telegram bot), httpx, OpenTelemetry, prometheus-client, Sentry, PyJWT/joserfc, argon2.
- Entrypoints: `entrypoints/api_main.py` (API :8000), `bot_main.py` (:8080), `worker_main.py` (:9090 health).
- Package manager: `uv` (pyproject + uv.lock). **uv not installed** → will install.
- Data stores: PostgreSQL 15 (compose), Redis 7.4 (compose).
- Tests: pytest (large suite), ruff, mypy, bandit, pip-audit.
- OpenAPI spec: `docs/handoff/openapi.json` — **166 paths** (Bayan Library API v1.0.0).
- Endpoint catalog: `docs/04-contracts/endpoints.catalog.md`.
- API prefix: `/api/v1`.
- Env vars (names only): `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET_KEY`, `ADMIN_ID`, `BOT_TOKEN`, `GROQ_API_KEY`, `AUDIT_HMAC_KEY`, `ENVIRONMENT`, `DISCOVERY_*`, `AUTH_*`.

### 4.3 Databases / external services
- PostgreSQL (local via compose; production uses Neon per Dockerfile comments).
- Redis (cache / rate limits / queues).
- Telegram Bot API (aiogram) — external.
- Groq / Google GenAI — external AI providers.
- S3-compatible object storage (boto3, presigned uploads).
- Sentry, OpenTelemetry OTLP — optional observability.

## 5. Ports

| Port | Owner | Notes |
|---|---|---|
| 2000 | Codespaces / app | currently listening |
| 2222 | SSH | Codespaces |
| 3000 | (free) | reserved for frontend |
| 8000 | (free) | reserved for backend API |
| 8080 | (free) | reserved for bot |
| 9090 | (free) | reserved for worker health |
| 3001 | (free) | reserved for Grafana |
| 9091 | (free) | reserved for Prometheus |
| 4040 | (free) | reserved for Pyroscope |
| 3100 | (free) | reserved for Loki |
| 3200 | (free) | reserved for Tempo |
| 8081 | (free) | reserved for ZAP |

## 6. Existing monitoring / testing tools
- Application-level: `prometheus-client` (backend), OpenTelemetry SDK, Sentry SDK.
- Frontend: Playwright e2e suite (40+ specs), Vitest, axe-core, Lighthouse CI.
- Backend: pytest, ruff, mypy, bandit, pip-audit, import-linter.
- **No standalone monitoring stack** (Prometheus/Grafana/Loki/Pyroscope) installed.

## 7. Resource constraints / limitations
- Only 2 vCPU and ~7.8 GiB RAM: heavy full-stack + full monitoring stack concurrently is risky. The audit platform starts monitoring selectively and documents any service it cannot run.
- Docker daemon is containerized; nested containers work but image pulls consume the 18 G free disk. Large images (ZAP, Grafana, Pyroscope) will be pulled one at a time.
- No swap: memory-heavy operations (frontend `next build`, backend `uv sync`) must be run sequentially.
- Python 3.14 is the system Python; backend requires >=3.11 and pins many packages — `uv` will create an isolated venv to avoid contaminating the system interpreter.
- The target application needs external secrets (Telegram, Groq, S3). The audit runtime uses an isolated local stack with generated placeholder secrets; external integrations are not exercised.

## 8. Data sources for discovery
- Frontend routes: `find Bayan-frontend-main/app -name page.tsx` (19).
- Backend endpoints: `docs/handoff/openapi.json` (166 paths) + `docs/04-contracts/endpoints.catalog.md`.
- API contract: `docs/04-contracts/API_CONTRACT.md`.
- Architecture: `docs/01-architecture.md`, `ARCHITECTURE.md`.
