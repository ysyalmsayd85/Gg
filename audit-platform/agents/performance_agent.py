"""Performance Agent — k6 load / stress / spike / soak execution and analysis."""

from __future__ import annotations

import json

from .base import BaseAgent, AgentResult


class PerformanceAgent(BaseAgent):
    name = "performance"
    description = "k6 load testing and response-time / throughput analysis"

    def _parse_summary(self, path) -> dict:
        if not path.exists():
            return {}
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            return {}
        metrics = data.get("metrics", {})

        def vals(name: str) -> dict:
            entry = metrics.get(name, {})
            # k6 --summary-export writes flat metric objects; older/alternate
            # formats nest them under "values". Support both.
            return entry.get("values", entry) if isinstance(entry, dict) else {}

        dur = vals("http_req_duration")
        reqs = vals("http_reqs")
        failed = vals("http_req_failed")
        return {
            "avg_ms": dur.get("avg"),
            "min_ms": dur.get("min"),
            "max_ms": dur.get("max"),
            "p50_ms": dur.get("p(50)", dur.get("med")),
            "p90_ms": dur.get("p(90)"),
            "p95_ms": dur.get("p(95)"),
            "p99_ms": dur.get("p(99)"),
            "requests": reqs.get("count"),
            "rps": reqs.get("rate"),
            "error_rate": failed.get("rate", failed.get("value")),
            "throttled_rate": vals("throttled").get("rate", vals("throttled").get("value")),
        }

    def _run_scenario(self, script: str, env: dict[str, str], timeout: int) -> dict:
        import os

        summary = self.root / "raw" / f"k6-{script.replace('.js', '')}-summary.json"
        cmd = [
            self.which("k6") or "k6",
            "run",
            "--summary-export", str(summary),
            "--summary-trend-stats", "avg,min,med,max,p(50),p(90),p(95),p(99)",
            f"performance/{script}",
        ]
        old = {k: os.environ.get(k) for k in env}
        os.environ.update(env)
        try:
            proc = self.run_cmd(cmd, timeout=timeout, cwd=self.root)
        finally:
            for k, v in old.items():
                if v is None:
                    os.environ.pop(k, None)
                else:
                    os.environ[k] = v
        self.write_raw(f"k6-{script}.stdout.log", proc["stdout"] + "\n" + proc["stderr"])
        return {"scenario": script, "exit_ok": proc["ok"], **self._parse_summary(summary)}

    def run(self) -> AgentResult:
        t0 = self._start()
        k6 = self.which("k6")
        api = self.config["targets"]["api_url"]
        if not k6:
            self.result.status = "blocked"
            self.result.summary = "k6 is not installed (run scripts/install-tools.sh)."
            self._write_blocked("k6_unavailable")
            return self._finish(t0)
        if not self.port_open("localhost", 8000):
            self.result.status = "blocked"
            self.result.summary = f"API not reachable at {api}; performance tests skipped."
            self._write_blocked("api_unreachable")
            return self._finish(t0)

        heavy = self.config["safety"]["allow_heavy_load"] or self.env_flag("ALLOW_HEAVY_LOAD", False)
        max_vus = self.config["safety"]["max_virtual_users"]
        stage_dur = self.config["performance"]["duration_per_stage"]
        base_env = {
            "BASE_URL": api,
            "K6_STAGE_DURATION": stage_dur,
            "K6_MAX_VUS": str(max_vus),
        }
        scenarios = []
        # Light normal/gradual load is always safe.
        scenarios.append(
            self._run_scenario(
                "load-test.js",
                {**base_env, "K6_STAGE_VUS": "1,5" if not heavy else "1,5,10,25"},
                timeout=900,
            )
        )
        if heavy:
            scenarios.append(self._run_scenario("stress-test.js", base_env, timeout=1200))
            scenarios.append(self._run_scenario("spike-test.js", base_env, timeout=900))
            scenarios.append(self._run_scenario("soak-test.js", {**base_env, "K6_SOAK_DURATION": "5m"}, timeout=1200))

        report = {
            "agent": self.name,
            "generated_at": self.result.started_at,
            "api_base": api,
            "heavy_load_approved": heavy,
            "max_virtual_users": max_vus,
            "scenarios": scenarios,
            "note": (
                "Only the light load scenario ran. Stress/spike/soak require ALLOW_HEAVY_LOAD=1 "
                "and explicit approval."
                if not heavy
                else "Full approved performance suite executed."
            ),
        }
        self.write_report("performance-report.json", report)
        (self.root.parent / "reports" / "performance-report.json").write_text(
            json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        load = scenarios[0]
        self.result.status = "pass" if load.get("exit_ok") else "fail"
        self.result.summary = (
            f"Load test: {load.get('requests')} reqs, {load.get('rps')} rps, "
            f"p95 {load.get('p95_ms')} ms, 5xx/network error rate {load.get('error_rate')}, "
            f"429 throttle rate {load.get('throttled_rate')}. "
            f"Heavy suite {'ran' if heavy else 'gated'}."
        )
        self.result.metrics = load
        return self._finish(t0)

    def _write_blocked(self, reason: str) -> None:
        report = {
            "agent": self.name,
            "generated_at": self.result.started_at,
            "status": "blocked",
            "reason": reason,
            "scenarios": [],
        }
        self.write_report("performance-report.json", report)
        (self.root.parent / "reports" / "performance-report.json").write_text(
            json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
        )
