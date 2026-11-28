# Database Performance Report

> Generated: 2026-11-28T19:43:32+00:00 by the Reporting Agent.

## Data stores
- PostgreSQL (asyncpg + SQLAlchemy 2 async), Redis (cache/rate limits/queues).

## Checks
| Check | Status | Evidence |
|---|---|---|
| Database reachable | yes | infrastructure services: ['frontend', 'backend_api', 'grafana', 'prometheus', 'pyroscope', 'loki'] |
| Slow query log | not collected | requires a running DB + postgres exporter |
| Connection pool metrics | not collected | requires postgres exporter / app metrics |
| Missing indexes | not analysed | requires DB access and EXPLAIN sampling |

## Notes
- No production database was accessed. No schema was modified and no migration was run against a production database.
- To populate this report: start the isolated PostgreSQL, add a postgres exporter to `docker/prometheus/prometheus.yml`, run the API under load, then re-run the audit.
- API latency collected without a DB is reported in `reports/api-test-report.json`.
