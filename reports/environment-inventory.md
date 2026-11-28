# Environment Inventory

> Generated: 2026-11-28 (Phase 0 discovery, refreshed after Phase 2 installation)
> Method: live inspection of the running Codespace. No secret values are recorded here.

## 1. Host

| Item | Value |
|---|---|
| Operating system | Ubuntu 24.04.5 LTS (Noble Numbat), kernel 6.8.0-1070-azure |
| Architecture | x86_64 |
| Environment | GitHub Codespaces (containerized Docker host) |
| CPU | 2 vCPU — Intel(R) Xeon(R) Platinum 8370C @ 2.80GHz |
| RAM | 7.8 GiB total, ~5.2 GiB available at start |
| Swap | 0 B (no swap) |
| Disk (`/workspaces`) | 32 G total; ~8 G free after tool/image install |
| Docker | 29.9.2-2 (daemon reachable, containerized / Docker-in-Docker) |
| Docker Compose | v5.6.1 |

## 2. Toolchain (verified after installation)

| Tool | Version | Status |
|---|---|---|
| Node.js | v24.22.2 | installed |
| npm | 11.19.1 | installed |
| pnpm | 12.16.1 | installed |
| Python (system) | 3.14.2 | installed |
| Python (backend venv) | 3.12.3 | installed via `uv sync --python /usr/bin/python3.12` |
| pip | 26.2.2 | installed |
| uv | 0.13.10 | **installed** (`~/.local/bin/uv`) |
| Git | 2.56.0 | installed |
| OpenCode | 1.19.6 | installed |
| Java | 25.0.5 LTS | installed (needed by ZAP container) |
| Playwright (@playwright/test) | 1.52.0 | installed |
| Playwright core (MCP dependency) | 1.55.0-alpha-2025-08-12 | installed |
| Chromium builds | 1169, 1186 (+ headless shells) | installed |
| Chrome channel | installed | installed (for Playwright MCP) |
| Playwright MCP | 0.0.34 | installed + verified |
| k6 | v0.57.0 | **installed** (`.tools/bin/k6`) |
| py-spy | 0.4.4 | **installed** |
| memray | 1.21.0 | **installed** |
| OWASP ZAP | `ghcr.io/zaproxy/zaproxy:stable` | image pulled, baseline scan executed |
| Prometheus | prom/prometheus:v3.5.0 | running on :9091 |
| Grafana | grafana/grafana:11.6.0 | running on :3001 |
| Loki | grafana/loki:3.4.2 | running on :3100 |
| Pyroscope | grafana/pyroscope:1.11.0 | running on :4040 |
| node-exporter | prom/node-exporter:v1.9.1 | running on :9100 |
| cAdvisor | gcr.io/cadvisor/cadvisor:v0.49.1 | running on :8082 |

## 3. OpenCode configuration

- Config file: `~/.config/opencode/opencode.jsonc`
- `$schema` preserved. A single local MCP server, `playwright`, was added:
  `npx -y @playwright/mcp@0.0.34 --headless --no-sandbox --isolated`.
- No pre-existing MCP servers were present; none were removed or modified.
- Model/provider settings were **not** changed.
- Verified with a real JSON-RPC handshake: `initialize`, `tools/list` (24 tools),
  `browser_navigate` to `about:blank`, `browser_close`.
- OpenCode loads MCP config at startup — restart the client to pick it up.

## 4. Projects in workspace

### 4.1 `Bayan-frontend-main` — Next.js 16 / React 19
- Framework: Next.js 16.3.3 (App Router, Turbopack), React 19, TypeScript 5.7.3.
- Styling: Tailwind CSS 4, shadcn, base-ui.
- State: Zustand 5.
- Tests: Vitest 4 (unit), Playwright 1.61.1 (e2e), Lighthouse CI, axe.
- Package manager: pnpm (lockfile present). `pnpm install --frozen-lockfile` run.
- Dev/start: `pnpm dev` (port 3000) / `pnpm build && pnpm start`.
- Pages: 19 `page.tsx` routes (see `reports/routes-inventory.json`).
- Env vars (names only): `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_ENV`,
  `NEXT_PUBLIC_*_FEATURE_*` flags, Google/Telegram/VAPID public keys.
- Auth: refresh cookie `bayan_refresh`; middleware gates routes.

### 4.2 `Bayan-backend-main` — Python FastAPI
- Framework: FastAPI (>=0.110), SQLAlchemy 2 async, Alembic, Pydantic 2.
- Runtime deps: asyncpg, redis, aiogram, httpx, OpenTelemetry, prometheus-client,
  Sentry, PyJWT/joserfc, argon2.
- Entrypoints: `entrypoints/api_main.py` (API :8000), `bot_main.py` (:8080),
  `worker_main.py` (:9090 health).
- Package manager: `uv` (pyproject + uv.lock). Isolated `.venv` created with
  Python 3.12.3 and synced `--frozen`.
- Data stores: PostgreSQL 15 (compose), Redis 7.4 (compose).
- Tests: pytest, ruff, mypy, bandit, pip-audit.
- OpenAPI spec: `docs/handoff/openapi.json` — 194 operations / 166 paths.
- API prefix: `/api/v1`.
- Env vars (names only): `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET_KEY`, `ADMIN_ID`,
  `BOT_TOKEN`, `GROQ_API_KEY`, `ADMIN_API_KEY`, `AUDIT_HMAC_KEY`, `ENVIRONMENT`,
  `DISCOVERY_*`, `AUTH_*`.

### 4.3 Databases / external services
- PostgreSQL (isolated local container, host port 5432 published via the audit override).
- Redis (isolated local container, host port 6379 published via the audit override).
- Telegram Bot API (aiogram) — external, intentionally disabled (no token).
- Groq / Google GenAI — external, intentionally disabled (no key; AI features
  return "service unavailable").
- S3-compatible object storage (boto3) — external, not exercised.
- Sentry, OpenTelemetry OTLP — optional observability, not configured.

## 5. Ports (as executed)

| Port | Owner | Status |
|---|---|---|
| 3000 | Frontend (Next.js dev) | up |
| 8000 | Backend API (uvicorn) | up |
| 5432 | PostgreSQL (isolated) | up |
| 6379 | Redis (isolated) | up |
| 3001 | Grafana | up |
| 9091 | Prometheus | up |
| 9100 | node-exporter | up |
| 8082 | cAdvisor | up |
| 3100 | Loki | up |
| 4040 | Pyroscope | up |
| 3200 | Tempo | not started (optional `tracing` profile) |
| 8081 | ZAP daemon | stopped; baseline runs one-shot with host networking |

## 6. Monitoring / testing tools

- Application-level: `prometheus-client` (backend), OpenTelemetry SDK, Sentry SDK.
- Frontend: Playwright e2e suite, Vitest, axe-core, Lighthouse CI.
- Backend: pytest, ruff, mypy, bandit, pip-audit, import-linter.
- Standalone monitoring stack: Prometheus, Grafana, Loki, Pyroscope, node-exporter,
  cAdvisor (started by the audit platform).
- Known limitation: backend `/metrics` requires an admin key (`X-Admin-Key` or
  `Authorization: Bearer`), so Prometheus's `bayan-backend` target is **down**
  rather than embedding the key in a committed config. `bayan-worker` is down
  because the worker process is not started. Documented in the validation report.

## 7. Resource constraints / limitations
- Only 2 vCPU and ~7.8 GiB RAM: the full stack plus monitoring runs, but heavy
  builds/tests must be sequential. No swap.
- Docker daemon is containerized; nested containers work. Images total ~5–6 GB.
- The target application's external integrations (Telegram, Groq, S3) are not
  exercised; the audit runtime uses local placeholder secrets only.
- Browser audit runs against `next dev`; hydration-mismatch console warnings are
  recorded as warnings (not page failures) and reported separately.

## 8. Data sources for discovery
- Frontend routes: `app/**/page.tsx` (19 static routes + dynamic routes).
- Backend endpoints: `docs/handoff/openapi.json` (194 operations).
- Architecture: `docs/01-architecture.md`, `ARCHITECTURE.md`.
