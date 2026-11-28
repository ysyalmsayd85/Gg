# Installation & Integration Validation (Phase 14)

> Generated: 2026-11-28. Each item was checked independently against the running
> environment. Installation is not treated as operation: only checks that were
> actually exercised are marked **VERIFIED**.

## Status legend

`INSTALLED` present on disk · `CONFIGURED` wired into the platform · `VERIFIED`
exercised successfully · `PARTIAL` some sub-checks blocked · `BLOCKED` cannot run
here · `NOT AVAILABLE` not installed.

## Tool validation

| # | Item | Status | Evidence |
|---|---|---|---|
| 1 | Playwright installation | INSTALLED · VERIFIED | `@playwright/test` 1.52.0; `playwright-core` 1.55.0-alpha; Chromium builds 1169 + 1186 |
| 2 | Chromium startup | VERIFIED | Headless launch returned page title `ok`; browser audit navigated 17 pages |
| 3 | Playwright MCP connectivity | CONFIGURED · VERIFIED | JSON-RPC handshake; 24 tools; `browser_navigate` + `browser_close` succeeded |
| 4 | OWASP ZAP availability | INSTALLED · VERIFIED | `ghcr.io/zaproxy/zaproxy:stable` image; one-shot container ran |
| 5 | ZAP scan execution | VERIFIED | `zap-baseline.py` passive scan produced 13 alerts (2 Medium, 6 Low, 5 Info) |
| 6 | k6 installation | INSTALLED · VERIFIED | `k6 v0.57.0` at `.tools/bin/k6` |
| 7 | k6 test execution | VERIFIED | Load scenario ran: 276 requests, 6.85 rps, p95 ≈ 10.9 ms |
| 8 | Prometheus availability | CONFIGURED · VERIFIED | v3.5.0 on :9091; `/api/v1/query?query=up` returns data |
| 9 | Grafana availability | CONFIGURED · VERIFIED | v11.6.0 on :3001; `/api/health` = ok; 4 datasources; 13 provisioned dashboards |
| 10 | Pyroscope availability | CONFIGURED · VERIFIED | v1.11.0 on :4040; HTTP 200 (ingester logs a warm-up notice) |
| 11 | Loki availability | CONFIGURED · VERIFIED | v3.4.2 on :3100; HTTP 200 (ingester logs a warm-up notice) |
| 12 | Metrics collection | PARTIAL | node-exporter + cAdvisor scraped **up**; `bayan-backend` **down** (admin-key protected `/metrics`); `bayan-worker` **down** (worker not started) |
| 13 | Dashboard functionality | VERIFIED | `dashboards/index.html` HTTP 200; `data.js` HTTP 200 with live audit data; Grafana dashboards listed via API |
| 14 | Report generation | VERIFIED | 19 deliverable files written to `reports/` (see below) |
| 15 | py-spy (Python CPU profiling) | INSTALLED · VERIFIED | `py-spy 0.4.4`; dump captured against backend PID |
| 16 | memray (Python memory profiling) | INSTALLED | `memray 1.21.0`; available for targeted runs |
| 17 | uv (backend runtime) | INSTALLED · VERIFIED | `uv 0.13.10`; backend `.venv` synced and API served |
| 18 | Docker / Compose | VERIFIED | Docker 29.9.2-2; Compose v5.6.1; monitoring + target containers running |

## Services verified

| Service | Endpoint | Result |
|---|---|---|
| Frontend | http://localhost:3000 | 200 / 307 redirect to auth; 17 routes rendered |
| Backend API | http://localhost:8000 | `/health/ready` = `{"status":"ok","database":"ok","redis":"ok"}` |
| PostgreSQL | localhost:5432 | healthy (container) |
| Redis | localhost:6379 | healthy (container) |
| Prometheus | http://localhost:9091 | up |
| Grafana | http://localhost:3001 | up |
| Loki | http://localhost:3100 | up |
| Pyroscope | http://localhost:4040 | up |
| node-exporter | localhost:9100 | up |
| cAdvisor | localhost:8082 | up |

## Known limitations (not fabricated as success)

- **Backend `/metrics` is BLOCKED for Prometheus.** It requires `X-Admin-Key` or
  `Authorization: Bearer <ADMIN_API_KEY>`. The audit platform deliberately does
  not commit that key into `docker/prometheus/prometheus.yml`; the target shows
  `down` with HTTP 400/401. To enable it, add an `authorization` block backed by
  a git-ignored credentials file.
- **Worker metrics are down** because `worker_main` is not started in the
  isolated runtime.
- **Tempo** is not started (optional `tracing` profile); no traces are collected.
- **Active ZAP scanning and heavy k6 (stress/spike/soak)** were **not** run —
  they require explicit human approval (`ALLOW_ACTIVE_SCAN=1`,
  `ALLOW_HEAVY_LOAD=1`) and an authorized isolated target.
- Browser hydration mismatches are real `next dev` console warnings; they are
  recorded as warnings (37 across 17 pages) rather than page failures to avoid
  false positives.

## Generated deliverables

`reports/`: executive-summary.md, environment-inventory.md, architecture-report.md,
application-discovery.json, routes-inventory.json, ui-test-report.json,
api-test-report.json, database-performance-report.md, security-report.json,
security-summary.md, performance-report.json, memory-analysis-report.md,
cpu-analysis-report.md, infrastructure-report.md, resource-analysis-report.json,
failures.md, recommendations.md, test-coverage.md, mcp-integration-report.md,
installation-validation.md, final-delivery.md.
