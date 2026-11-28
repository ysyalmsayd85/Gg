"""API Testing Agent — OpenAPI-driven endpoint checks (safe, read-only by default)."""

from __future__ import annotations

import json
import statistics

from .base import BaseAgent, AgentResult

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
WRITE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


class APITestingAgent(BaseAgent):
    name = "api_testing"
    description = "Endpoint discovery + safe request/response validation"

    def run(self) -> AgentResult:
        t0 = self._start()
        api_base = self.config["targets"]["api_url"]
        spec_path = (self.root / self.config["targets"]["openapi_spec"]).resolve()
        if not spec_path.exists():
            self.result.status = "blocked"
            self.result.summary = f"OpenAPI spec missing at {spec_path}"
            return self._finish(t0)

        spec = json.loads(spec_path.read_text(encoding="utf-8"))
        operations = []
        for path, methods in spec.get("paths", {}).items():
            for method in methods:
                if method.upper() in SAFE_METHODS | WRITE_METHODS:
                    operations.append((method.upper(), path))

        if not self.port_open("localhost", 8000):
            self.result.status = "blocked"
            self.result.summary = (
                f"API not reachable at {api_base}; {len(operations)} endpoints discovered but not exercised. "
                "Start the backend (scripts/start-audit.sh) to run API tests."
            )
            report = {
                "agent": self.name,
                "generated_at": self.result.started_at,
                "api_base": api_base,
                "status": "blocked",
                "reason": "api_unreachable",
                "endpoints_discovered": len(operations),
                "tested": 0,
                "results": [],
            }
            self.write_report("api-test-report.json", report)
            (self.root.parent / "reports" / "api-test-report.json").write_text(
                json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
            )
            return self._finish(t0)

        allow_write = self.env_flag("ALLOW_WRITE_REQUESTS", False)
        timeout = self.config["safety"]["request_timeout_seconds"]
        results = []
        latencies = []
        for method, path in operations:
            if method in WRITE_METHODS and not allow_write:
                results.append(
                    {
                        "method": method,
                        "path": path,
                        "status": "skipped",
                        "reason": "write method disabled (set ALLOW_WRITE_REQUESTS=1)",
                    }
                )
                continue
            # Substitute path params with a benign id so the route resolves.
            concrete = path
            while "{" in concrete:
                start = concrete.index("{")
                end = concrete.index("}", start)
                concrete = concrete[:start] + "1" + concrete[end + 1 :]
            url = api_base.rstrip("/") + concrete
            resp = self.http_request(url, method=method, timeout=timeout)
            latencies.append(resp.get("latency_ms", 0))
            body = resp.get("body", "")
            json_ok = True
            if resp.get("status") and 200 <= resp["status"] < 300 and body:
                try:
                    json.loads(body)
                except Exception:  # noqa: BLE001
                    json_ok = False
            results.append(
                {
                    "method": method,
                    "path": path,
                    "url": url,
                    "http_status": resp.get("status"),
                    "latency_ms": resp.get("latency_ms"),
                    "ok": resp.get("status") is not None,
                    "json_valid": json_ok,
                    "error": resp.get("error"),
                }
            )

        tested = [r for r in results if r.get("http_status") is not None]
        p95 = 0.0
        if latencies:
            latencies_sorted = sorted(latencies)
            idx = min(len(latencies_sorted) - 1, int(round(0.95 * (len(latencies_sorted) - 1))))
            p95 = latencies_sorted[idx]
        report = {
            "agent": self.name,
            "generated_at": self.result.started_at,
            "api_base": api_base,
            "endpoints_discovered": len(operations),
            "tested": len(tested),
            "skipped_write": len([r for r in results if r.get("status") == "skipped"]),
            "latency": {
                "avg_ms": round(statistics.mean(latencies), 1) if latencies else None,
                "p95_ms": p95 if latencies else None,
                "max_ms": max(latencies) if latencies else None,
            },
            "results": results,
        }
        self.write_report("api-test-report.json", report)
        (self.root.parent / "reports" / "api-test-report.json").write_text(
            json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        self.result.status = "pass"
        self.result.summary = f"Exercised {len(tested)}/{len(operations)} endpoints (writes skipped unless enabled)."
        self.result.metrics = report["latency"]
        return self._finish(t0)
