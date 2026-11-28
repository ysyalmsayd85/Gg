# Recommendations

> Generated: 2026-11-28T19:43:32+00:00

1. Start the isolated runtime and ZAP before re-running the audit so browser, API, security and performance checks execute instead of reporting `blocked`.
2. Install `uv` and `k6` via `scripts/install-tools.sh` for backend tests and load tests.
3. Run ZAP active scanning only in the isolated environment with explicit approval (`ALLOW_ACTIVE_SCAN=1`).
4. Add a seeded test user/dataset so authenticated flows (admin, library, billing) can be exercised.
5. Keep the monitoring stack (Prometheus/Grafana/Loki/Pyroscope) running during load tests to capture CPU/RAM traces and correlate with response times.
6. Treat ZAP baseline alerts as *potential* until manually verified.
