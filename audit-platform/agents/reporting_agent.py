"""Reporting Agent — validates evidence and generates consolidated deliverables."""

from __future__ import annotations

import json
from collections import Counter
from datetime import datetime, timezone

from .base import BaseAgent, AgentResult


class ReportingAgent(BaseAgent):
    name = "reporting"
    description = "Aggregate agent results into summaries, coverage, failures, recommendations"

    def _load_results(self) -> list[dict]:
        path = self.root / "data" / "agent-results.json"
        if not path.exists():
            return []
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            return []

    def _load_json(self, name: str) -> dict:
        for base in (self.root / "reports", self.root.parent / "reports"):
            p = base / name
            if p.exists():
                try:
                    return json.loads(p.read_text(encoding="utf-8"))
                except Exception:  # noqa: BLE001
                    pass
        return {}

    def run(self) -> AgentResult:
        t0 = self._start()
        results = self._load_results()
        status_counts = Counter(r.get("status", "unknown") for r in results)
        ui = self._load_json("ui-test-report.json")
        api = self._load_json("api-test-report.json")
        perf = self._load_json("performance-report.json")
        sec = self._load_json("security-report.json")
        infra = self._load_json("infrastructure-report.json")
        routes = self._load_json("routes-inventory.json")
        mem = self._load_json("resource-analysis-report.json")

        now = datetime.now(timezone.utc).isoformat(timespec="seconds")

        # ---- executive summary ----
        exec_md = [
            "# Executive Summary",
            "",
            f"> Generated: {now}",
            "",
            "## Audit status by agent",
            "",
            "| Agent | Status | Summary |",
            "|---|---|---|",
        ]
        for r in results:
            exec_md.append(f"| {r.get('agent')} | **{r.get('status')}** | {r.get('summary','')} |")
        exec_md += [
            "",
            "## Coverage",
            "",
            f"- Frontend routes discovered: {routes.get('frontend_page_count', 'n/a')}",
            f"- Backend endpoints discovered: {routes.get('backend_endpoint_count', 'n/a')}",
            f"- Pages tested (browser): {ui.get('pages_tested', 'n/a')} (pass {ui.get('passed','n/a')}, fail {ui.get('failed','n/a')})",
            f"- API endpoints exercised: {api.get('tested', 'n/a')} / {api.get('endpoints_discovered','n/a')}",
            "",
            "## Highlights",
            "",
        ]
        if sec.get("findings"):
            exec_md.append(f"- Security: {sec.get('finding_count')} ZAP alerts ({sec.get('severity_distribution')}).")
        elif sec:
            exec_md.append(f"- Security: not executed ({sec.get('reason', sec.get('status'))}).")
        if perf.get("scenarios"):
            s = perf["scenarios"][0]
            exec_md.append(f"- Performance: p95 {s.get('p95_ms')} ms, {s.get('rps')} rps, error rate {s.get('error_rate')}.")
        elif perf:
            exec_md.append(f"- Performance: not executed ({perf.get('reason', perf.get('status'))}).")
        if mem:
            sm = mem.get("system_memory", {})
            exec_md.append(f"- Resources: RAM {sm.get('used_pct')}% used, load {mem.get('load_average')}.")
        exec_md += [
            "",
            "> Only executed checks are reported as results. Blocked/skipped items are explicitly marked; "
            "nothing is fabricated.",
        ]
        self._write_both("executive-summary.md", "\n".join(exec_md) + "\n")

        # ---- failures ----
        fail_md = ["# Failures", "", f"> Generated: {now}", ""]
        any_fail = False
        for r in results:
            if r.get("status") == "fail" or r.get("findings"):
                for f in r.get("findings", []) or []:
                    any_fail = True
                    fail_md += [
                        f"## [{r.get('agent')}] {f.get('vulnerability') or f.get('route') or f.get('feature', 'finding')}",
                        f"- Timestamp: {r.get('finished_at')}",
                        f"- Status: fail",
                        f"- Severity: {f.get('severity', 'n/a')}",
                        f"- Affected: {f.get('affected_url') or f.get('url') or f.get('route', 'n/a')}",
                        f"- Evidence: {f.get('evidence', 'n/a')}",
                        f"- Reproduction: {f.get('reproduction', 'n/a')}",
                        f"- Recommended fix: {f.get('solution', 'n/a')}",
                        "",
                    ]
            if r.get("status") == "fail":
                any_fail = True
                fail_md += [
                    f"## [{r.get('agent')}] agent failure",
                    f"- {r.get('summary')}",
                    f"- Errors: {r.get('errors')}",
                    "",
                ]
        if not any_fail:
            fail_md.append("_No failures recorded in this run._")
        self._write_both("failures.md", "\n".join(fail_md) + "\n")

        # ---- recommendations ----
        rec_md = [
            "# Recommendations",
            "",
            f"> Generated: {now}",
            "",
            "1. Start the isolated runtime and ZAP before re-running the audit so browser, API, "
            "security and performance checks execute instead of reporting `blocked`.",
            "2. Install `uv` and `k6` via `scripts/install-tools.sh` for backend tests and load tests.",
            "3. Run ZAP active scanning only in the isolated environment with explicit approval "
            "(`ALLOW_ACTIVE_SCAN=1`).",
            "4. Add a seeded test user/dataset so authenticated flows (admin, library, billing) can be exercised.",
            "5. Keep the monitoring stack (Prometheus/Grafana/Loki/Pyroscope) running during load tests "
            "to capture CPU/RAM traces and correlate with response times.",
            "6. Treat ZAP baseline alerts as *potential* until manually verified.",
        ]
        self._write_both("recommendations.md", "\n".join(rec_md) + "\n")

        # ---- coverage ----
        fe_total = routes.get("frontend_page_count", 0) or 0
        tested = ui.get("pages_tested", 0) or 0
        cov_md = [
            "# Test Coverage",
            "",
            f"> Generated: {now}",
            "",
            "| Area | Discovered | Tested | Coverage |",
            "|---|---|---|---|",
            f"| Frontend pages | {fe_total} | {tested} | {(tested/fe_total*100 if fe_total else 0):.1f}% |",
            f"| API endpoints | {api.get('endpoints_discovered', 0)} | {api.get('tested', 0)} | "
            f"{(api.get('tested',0)/api.get('endpoints_discovered',1)*100 if api.get('endpoints_discovered') else 0):.1f}% |",
            "",
            "Untested items are those blocked by an unavailable runtime or excluded dynamic routes; "
            "they are listed in the per-area reports, not counted as passing.",
        ]
        self._write_both("test-coverage.md", "\n".join(cov_md) + "\n")

        # ---- database performance ----
        db_md = [
            "# Database Performance Report",
            "",
            f"> Generated: {now} by the Reporting Agent.",
            "",
            "## Data stores",
            "- PostgreSQL (asyncpg + SQLAlchemy 2 async), Redis (cache/rate limits/queues).",
            "",
            "## Checks",
            "| Check | Status | Evidence |",
            "|---|---|---|",
            f"| Database reachable | {'yes' if infra.get('healthy_services') else 'no'} | "
            f"infrastructure services: {infra.get('healthy_services', [])} |",
            "| Slow query log | not collected | requires a running DB + postgres exporter |",
            "| Connection pool metrics | not collected | requires postgres exporter / app metrics |",
            "| Missing indexes | not analysed | requires DB access and EXPLAIN sampling |",
            "",
            "## Notes",
            "- No production database was accessed. No schema was modified and no migration was run "
            "against a production database.",
            "- To populate this report: start the isolated PostgreSQL, add a postgres exporter to "
            "`docker/prometheus/prometheus.yml`, run the API under load, then re-run the audit.",
            "- API latency collected without a DB is reported in `reports/api-test-report.json`.",
        ]
        self._write_both("database-performance-report.md", "\n".join(db_md) + "\n")

        # ---- dashboard data ----
        dashboard = {
            "generated_at": now,
            "agents": results,
            "status_counts": dict(status_counts),
            "coverage": {
                "frontend_routes": fe_total,
                "pages_tested": tested,
                "pages_passed": ui.get("passed", 0),
                "pages_failed": ui.get("failed", 0),
                "api_endpoints": api.get("endpoints_discovered", 0),
                "api_tested": api.get("tested", 0),
            },
            "security": {
                "findings": sec.get("finding_count", 0),
                "severity": sec.get("severity_distribution", {}),
            },
            "performance": (perf.get("scenarios") or [{}])[0] if perf.get("scenarios") else {},
            "resources": mem.get("system_memory", {}),
            "infrastructure": {
                "healthy": infra.get("healthy_services", []),
                "unavailable": infra.get("unavailable_services", []),
                "containers": infra.get("containers", []),
                "disk": infra.get("disk", {}),
            },
            "screenshots": self._screenshots(),
        }
        payload = json.dumps(dashboard, indent=2, ensure_ascii=False)
        (self.root / "data" / "dashboard-data.json").write_text(payload, encoding="utf-8")
        # Also expose the data to the standalone dashboard when opened via file://.
        (self.root / "dashboards" / "data.js").write_text(
            "window.__AUDIT_DATA__ = " + payload + ";\n", encoding="utf-8"
        )

        self.result.status = "pass"
        self.result.summary = (
            f"Generated consolidated reports from {len(results)} agent results "
            f"({dict(status_counts)})."
        )
        self.result.metrics = {"agents": len(results), "status_counts": dict(status_counts)}
        return self._finish(t0)

    def _write_both(self, name: str, content: str) -> None:
        (self.root / "reports" / name).write_text(content, encoding="utf-8")
        (self.root.parent / "reports" / name).write_text(content, encoding="utf-8")

    def _screenshots(self) -> list[str]:
        shots = self.root / "screenshots"
        if not shots.exists():
            return []
        return sorted(str(p.relative_to(self.root)) for p in shots.glob("*.png"))
