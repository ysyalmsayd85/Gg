# AGENTS.md — Audit Platform

Autonomous, multi-agent system auditing platform for the Bayan applications.
Every "agent" is a real executable Python module (no empty stubs). The
orchestrator runs them, collects evidence, and writes reports.

## Layout

```
agents/          executable agents + orchestrator
config/          audit configuration and env template
docker/          Prometheus / Grafana / Loki / Tempo / Pyroscope configs
scripts/         start / stop / run / install entry points
tests/browser/   reusable Playwright tests
browser/         browser helpers (console + network capture)
api/             OpenAPI-driven API test runner
security/        OWASP ZAP baseline + automation framework
performance/     k6 scenarios (load, stress, spike, soak)
dashboards/      unified HTML dashboard + Grafana dashboard JSON
reports/         generated audit reports
screenshots/ logs/ raw/ data/   evidence and raw output
```

## Commands

```sh
./scripts/start-audit.sh     # start monitoring stack + target runtime
./scripts/run-audit.sh       # run full audit (safe, passive defaults)
./scripts/stop-audit.sh      # stop everything started by the platform
./scripts/install-tools.sh   # (re)install external tools
```

## Agent contract

Each agent subclasses `agents.base.BaseAgent` and implements `run()` returning a
JSON-serialisable dict. Agents must:
- write raw evidence to `raw/` and structured results to `reports/`;
- record `status` (`pass` / `fail` / `blocked` / `skipped`) honestly;
- never fabricate results; mark unreachable targets `blocked` with a reason;
- never perform destructive actions, active scans, or large loads without approval
  (config flags `ALLOW_ACTIVE_SCAN`, `ALLOW_HEAVY_LOAD`).

## Safety
Passive by default. Active ZAP scans and heavy k6 stages are gated behind explicit
config flags. Never target anything outside the configured local/authorized URLs.
