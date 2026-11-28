# Final Delivery — Autonomous Audit Platform

> Generated: 2026-11-28. Everything below reflects the actual run in this
> Codespace. Nothing is claimed as passing unless it was executed.

## 1. Installed tools

| Tool | Version / image | Where |
|---|---|---|
| uv | 0.13.10 | `~/.local/bin/uv` |
| k6 | v0.57.0 | `audit-platform/.tools/bin/k6` |
| py-spy | 0.4.4 | `~/.local/bin/py-spy` |
| memray | 1.21.0 | `~/.local/bin/memray` |
| Playwright Test | 1.52.0 | `audit-platform/node_modules` |
| Playwright core | 1.55.0-alpha-2025-08-12 | `audit-platform/node_modules` |
| Chromium | builds 1169 + 1186 | `~/.cache/ms-playwright` |
| Chrome channel | installed | `~/.cache/ms-playwright` |
| Playwright MCP | 0.0.34 | OpenCode local MCP |
| OWASP ZAP | `ghcr.io/zaproxy/zaproxy:stable` | Docker image |
| Prometheus | prom/prometheus:v3.5.0 | container `audit-prometheus` |
| Grafana | grafana/grafana:11.6.0 | container `audit-grafana` |
| Loki | grafana/loki:3.4.2 | container `audit-loki` |
| Pyroscope | grafana/pyroscope:1.11.0 | container `audit-pyroscope` |
| node-exporter | prom/node-exporter:v1.9.1 | container `audit-node-exporter` |
| cAdvisor | gcr.io/cadvisor/cadvisor:v0.49.1 | container `audit-cadvisor` |
| PostgreSQL | postgres:15-alpine | container `bayan-backend-main-postgres-1` |
| Redis | redis:7.4-alpine | container `bayan-backend-main-redis-1` |

## 2. Configured integrations

- OpenCode ↔ Playwright MCP (stdio, headless, isolated) — verified.
- Prometheus ↔ node-exporter, cAdvisor, self — scraping.
- Grafana ↔ Prometheus, Loki, Pyroscope, Tempo datasources; 13 dashboards
  provisioned from `audit-platform/dashboards/grafana/`.
- Isolated backend ↔ PostgreSQL + Redis; API on :8000.
- Frontend (Next.js dev) on :3000 talking to the isolated API.

## 3. Connected MCP servers

| Server | Tools | Verified |
|---|---|---|
| `playwright` (local) | 24 | initialize, tools/list, browser_navigate, browser_close |

No other MCP servers were configured; none were removed.

## 4. Successful installation tests

Playwright Chromium launch, Playwright MCP handshake, ZAP baseline scan, k6 load
run, Prometheus query, Grafana health + dashboard listing, Loki/Pyroscope HTTP
200, node-exporter + cAdvisor scrape targets `up`, backend `/health/ready`, and
frontend HTTP 200.

## 5. Failed installations

None. No tool failed to install.

## 6. Missing dependencies / partial items

- Backend `/metrics` scrape is **BLOCKED** by admin-key auth (target `down`); the
  key is intentionally not committed into Prometheus config.
- `bayan-worker` is not started (target `down`).
- Tempo is not started (optional `tracing` profile); no traces collected.
- External integrations (Telegram, Groq, Google, S3) are disabled by design —
  no production credentials are used.

## 7. Environment limitations

2 vCPU / 7.8 GiB RAM / no swap; Docker-in-Docker; ~8 GiB free disk after images.
Heavy stress tests and active ZAP scanning are gated behind explicit approval.

## 8. Dashboard URLs and ports

| Service | URL | Credentials |
|---|---|---|
| Unified HTML dashboard | http://localhost:8088/index.html (serve `audit-platform/dashboards`) | none |
| Grafana | http://localhost:3001 | admin / audit-admin |
| Prometheus | http://localhost:9091 | none |
| Pyroscope | http://localhost:4040 | none |
| Loki | http://localhost:3100 | none |
| cAdvisor | http://localhost:8082 | none |
| Frontend | http://localhost:3000 | app auth |
| Backend API | http://localhost:8000 | app auth |

To serve the standalone dashboard:
`python3 -m http.server 8088 --directory audit-platform/dashboards`

## 9. Application startup

```sh
cd audit-platform
./scripts/start-audit.sh              # monitoring stack
./scripts/start-audit.sh --with-app   # + Postgres/Redis + backend + frontend
./scripts/start-audit.sh --security   # + ZAP daemon (optional)
```

`--with-app` creates the backend venv with `uv sync`, installs frontend deps with
`pnpm`, publishes Postgres/Redis ports via `docker/backend-infra.override.yml`,
and launches both apps detached (logs in `audit-platform/logs/`).

## 10. Audit startup

```sh
cd audit-platform
./scripts/run-audit.sh                                  # full, safe/passive
./scripts/run-audit.sh --only browser_qa api_testing    # subset (+ reporting)
```

## 11. Audit shutdown

```sh
cd audit-platform
./scripts/stop-audit.sh
```

Stops backend/frontend process groups and all audit + target containers.

## 12. Generated files

`reports/`: executive-summary.md, environment-inventory.md, architecture-report.md,
application-discovery.json, routes-inventory.json, ui-test-report.json,
api-test-report.json, database-performance-report.md, security-report.json,
security-summary.md, performance-report.json, memory-analysis-report.md,
cpu-analysis-report.md, infrastructure-report.md, resource-analysis-report.json,
failures.md, recommendations.md, test-coverage.md, mcp-integration-report.md,
installation-validation.md, final-delivery.md.

`audit-platform/`: `reports/`, `raw/`, `screenshots/` (17 PNGs), `data/`
(`agent-results.json`, `dashboard-data.json`), `dashboards/index.html` +
`dashboards/data.js`, `logs/`.

## 13. Actual test results

| Agent | Status | Result |
|---|---|---|
| discovery | pass | 19 frontend routes, 194 backend operations |
| infrastructure | pass | 6/8 services up (tempo + ZAP daemon intentionally off) |
| browser_qa | pass | 17/17 pages loaded, 0 fail, 37 hydration warnings |
| api_testing | pass | 81/194 exercised (113 writes skipped); avg 8.6 ms, p95 8.9 ms |
| security | pass | ZAP passive: 13 alerts (2 Medium, 6 Low, 5 Info) |
| performance | pass | 276 reqs, 6.85 rps, p95 10.9 ms, 0% 5xx/network, 53% 429 |
| memory_profiling | pass | RAM 51.1% used, load 2.93/2.47/2.42, py-spy available |
| reporting | pass | consolidated 7 agent results |

## 14. Security findings (ZAP baseline, passive — verify before treating as confirmed)

- **Medium** CSP: `script-src unsafe-eval` (4 instances).
- **Medium** CSP: `style-src unsafe-inline` (4 instances).
- **Low** Missing/invalid COEP, COOP, CORP headers.
- **Low** `X-Powered-By` information disclosure.
- **Low** Dangerous JS functions, Unix timestamp disclosure, non-storable content.
- **Informational** suspicious comments, etc.

No SQL injection/XSS/auth bypass was *confirmed*; ZAP baseline only observes.
Active scanning was not run.

## 15. Performance findings

- Load scenario: avg 5.4 ms, p50 4.0 ms, p90 9.6 ms, p95 10.9 ms, p99 16.8 ms,
  max 21 ms, 6.85 rps, 0% 5xx/network errors.
- **53% of requests were HTTP 429** from the app's rate limiter under 5 VUs on
  public endpoints. This is a real throttling behavior to tune or account for in
  client retry/backoff. It is tracked separately from server errors.
- Stress/spike/soak scenarios were **not executed** (require approval).

## 16. Memory and CPU findings

- System RAM: 4.06 GiB / 7.94 GiB (51.1%); no swap.
- Load average: 2.93 / 2.47 / 2.42 on 2 vCPU (high during concurrent audit).
- Backend process profiled with py-spy; dump in `raw/pyspy-dump.txt`.
- No memory leak is claimed: only short-window sampling was performed; a
  leak investigation needs a sustained soak run (gated).

## 17. Remaining tasks requiring approval

1. **Active ZAP scan** — set `ALLOW_ACTIVE_SCAN=1` and approve; isolated target only.
2. **Heavy k6 (stress/spike/soak)** — set `ALLOW_HEAVY_LOAD=1` and approve.
3. **Write-method API tests** — set `ALLOW_WRITE_REQUESTS=1` against seeded test data.
4. **Backend metrics scraping** — add a git-ignored Prometheus credentials file for
   `ADMIN_API_KEY` (not committed).
5. **Tempo tracing** — start the `tracing` profile and instrument exporters if desired.
6. **Authenticated browser/API flows** — seed a test user to exercise admin/library/
   billing flows that are currently 401 for anonymous sessions.
