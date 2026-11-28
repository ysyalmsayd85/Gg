"""Browser QA Agent — drives real Chromium via Playwright and summarises results."""

from __future__ import annotations

import json

from .base import BaseAgent, AgentResult


class BrowserQAAgent(BaseAgent):
    name = "browser_qa"
    description = "Real browser navigation, console/network error capture, screenshots"

    def run(self) -> AgentResult:
        t0 = self._start()
        frontend = self.config["targets"]["frontend_url"]
        if not self.port_open("localhost", 3000):
            self.result.status = "blocked"
            self.result.summary = (
                f"Frontend not reachable at {frontend}; browser audit skipped. "
                "Start the target runtime first (scripts/start-audit.sh)."
            )
            self.write_report("ui-test-report.json", self.result.to_dict())
            return self._finish(t0)

        node = self.which("node")
        if not node:
            self.result.status = "blocked"
            self.result.summary = "Node.js not available; cannot run Playwright."
            return self._finish(t0)

        proc = self.run_cmd(
            [node, "browser/run-browser-audit.mjs"],
            timeout=600,
            cwd=self.root,
        )
        self.write_raw("browser-audit.stdout.log", proc["stdout"] + "\n" + proc["stderr"])

        raw_path = self.root / "raw" / "browser-audit.json"
        if not raw_path.exists():
            self.result.status = "fail"
            self.result.summary = "Browser audit produced no output (see raw/browser-audit.stdout.log)."
            self.result.errors.append(proc["stderr"][-1000:])
            return self._finish(t0)

        data = json.loads(raw_path.read_text(encoding="utf-8"))
        if data.get("error"):
            self.result.status = "blocked"
            self.result.summary = data["error"]
            self.result.errors.append(data["error"])
            return self._finish(t0)

        findings = []
        for r in data.get("results", []):
            findings.append(
                {
                    "route": r.get("route"),
                    "status": "pass" if r.get("ok") else "fail",
                    "http_status": r.get("status"),
                    "title": r.get("title"),
                    "console_errors": len(r.get("consoleErrors", [])),
                    "page_errors": len(r.get("pageErrors", [])),
                    "hydration_warnings": len(r.get("warnings", [])),
                    "expected_auth_probes": len(r.get("expectedAuthProbes", [])),
                    "failed_requests": len(r.get("failedRequests", [])),
                    "screenshot": r.get("screenshot"),
                    "error": r.get("error"),
                    "reproduction": f"Open {r.get('url')} and inspect console/network.",
                }
            )
        report = {
            "agent": self.name,
            "generated_at": self.result.started_at,
            "base_url": data.get("baseURL"),
            "pages_tested": data.get("pagesTested", 0),
            "passed": data.get("passed", 0),
            "failed": data.get("failed", 0),
            "hydration_warnings": data.get("hydrationWarnings", 0),
            "expected_auth_probes": data.get("expectedAuthProbes", 0),
            "dynamic_routes_skipped": data.get("dynamicRoutesSkipped", []),
            "findings": findings,
        }
        self.write_report("ui-test-report.json", report)
        (self.root.parent / "reports" / "ui-test-report.json").write_text(
            json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
        )

        self.result.status = "pass" if report["pages_tested"] else "blocked"
        self.result.summary = (
            f"Tested {report['pages_tested']} pages: {report['passed']} pass, {report['failed']} fail, "
            f"{report['hydration_warnings']} hydration warnings."
        )
        self.result.metrics = {
            "pages_tested": report["pages_tested"],
            "passed": report["passed"],
            "failed": report["failed"],
        }
        self.result.findings = [f for f in findings if f["status"] == "fail"]
        return self._finish(t0)
