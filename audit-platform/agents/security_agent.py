"""Security Agent — OWASP ZAP passive baseline + finding normalisation."""

from __future__ import annotations

import json
import os

from .base import BaseAgent, AgentResult


class SecurityAgent(BaseAgent):
    name = "security"
    description = "OWASP ZAP passive scanning, vulnerability analysis, evidence"

    ZAP_IMAGE = "ghcr.io/zaproxy/zaproxy:stable"

    def _zap_image_present(self) -> bool:
        docker = self.which("docker")
        if not docker:
            return False
        return self.run_cmd([docker, "image", "inspect", self.ZAP_IMAGE], timeout=20)["ok"]

    def run(self) -> AgentResult:
        t0 = self._start()
        target = self.config["targets"]["frontend_url"]
        active = self.config["safety"]["allow_active_scan"] or self.env_flag("ALLOW_ACTIVE_SCAN", False)
        if not self.port_open("localhost", 3000):
            self.result.status = "blocked"
            self.result.summary = (
                f"Target {target} is not running; security scan skipped. "
                "Start the runtime and ZAP (scripts/start-audit.sh) first."
            )
            self._write_empty("target_unreachable")
            return self._finish(t0)

        zap_daemon = self.port_open("localhost", 8081)
        if not zap_daemon and not self._zap_image_present():
            self.result.status = "blocked"
            self.result.summary = (
                "OWASP ZAP is not running and its image is not present. Run "
                "scripts/start-audit.sh (pulls the ZAP image) or `docker pull "
                f"{self.ZAP_IMAGE}`."
            )
            self._write_empty("zap_unavailable")
            return self._finish(t0)

        scan_type = "active" if active else "baseline-passive"
        if zap_daemon:
            cmd = [
                "docker", "exec", self.config["tools"]["zap_container"],
                "zap-baseline.py", "-t", target,
                "-J", "/zap/wrk/zap-baseline.json",
                "-r", "/zap/wrk/zap-baseline.html", "-I",
            ]
        else:
            cmd = [
                "docker", "run", "--rm",
                "-v", f"{self.root / 'raw'}:/zap/wrk:rw",
                "--network", "host",
                self.ZAP_IMAGE,
                "zap-baseline.py", "-t", target,
                "-J", "/zap/wrk/zap-baseline.json",
                "-r", "/zap/wrk/zap-baseline.html", "-I",
            ]
        if active:
            cmd.append("-j")  # spider + passive; active attack rules still require explicit config
        proc = self.run_cmd(cmd, timeout=1800)
        self.write_raw("zap-baseline.stdout.log", proc["stdout"] + "\n" + proc["stderr"])

        report_json = self.root / "raw" / "zap-baseline.json"
        if not report_json.exists():
            self.result.status = "fail"
            self.result.summary = "ZAP ran but produced no JSON report (see raw/zap-baseline.stdout.log)."
            self.result.errors.append(proc["stderr"][-1500:])
            self._write_empty("zap_no_output")
            return self._finish(t0)

        data = json.loads(report_json.read_text(encoding="utf-8"))
        findings = []
        for site in data.get("site", []):
            for alert in site.get("alerts", []):
                findings.append(
                    {
                        "vulnerability": alert.get("name"),
                        "severity": (alert.get("riskdesc") or "").split(" ")[0] or alert.get("riskcode"),
                        "riskcode": alert.get("riskcode"),
                        "confidence": alert.get("confidence"),
                        "affected_url": alert.get("instances", [{}])[0].get("uri") if alert.get("instances") else site.get("@name"),
                        "evidence": (alert.get("instances", [{}])[0].get("evidence") if alert.get("instances") else ""),
                        "description": alert.get("desc"),
                        "solution": alert.get("solution"),
                        "reference": alert.get("reference"),
                        "count": len(alert.get("instances", [])),
                        "confirmed": False,
                        "classification": "potential" if alert.get("confidence", "").lower() != "high" else "probable",
                    }
                )
        sev_counts: dict[str, int] = {}
        for f in findings:
            sev_counts[f["severity"] or "Unknown"] = sev_counts.get(f["severity"] or "Unknown", 0) + 1
        report = {
            "agent": self.name,
            "generated_at": self.result.started_at,
            "target": target,
            "scan_type": scan_type,
            "active_scan_approved": active,
            "zap_version": data.get("@version"),
            "finding_count": len(findings),
            "severity_distribution": sev_counts,
            "findings": findings,
            "note": "ZAP baseline findings are passive observations; verify before treating as confirmed vulnerabilities.",
        }
        self.write_report("security-report.json", report)
        (self.root.parent / "reports" / "security-report.json").write_text(
            json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        self._write_summary_md(report)
        self.result.status = "pass"
        self.result.summary = f"ZAP {scan_type} scan complete: {len(findings)} alerts ({sev_counts})."
        self.result.metrics = {"findings": len(findings), "severity_distribution": sev_counts}
        self.result.findings = findings
        return self._finish(t0)

    def _write_empty(self, reason: str) -> None:
        report = {
            "agent": self.name,
            "generated_at": self.result.started_at,
            "status": "blocked",
            "reason": reason,
            "findings": [],
        }
        self.write_report("security-report.json", report)
        (self.root.parent / "reports" / "security-report.json").write_text(
            json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        (self.root.parent / "reports" / "security-summary.md").write_text(
            f"# Security Summary\n\n> {self.result.started_at}\n\nStatus: **BLOCKED** — {reason}.\n"
            "No security findings are reported because no scan was executed.\n",
            encoding="utf-8",
        )

    def _write_summary_md(self, report: dict) -> None:
        lines = [
            "# Security Summary",
            "",
            f"> Generated: {report['generated_at']} — target `{report['target']}` — scan: **{report['scan_type']}**",
            "",
            f"Total alerts: **{report['finding_count']}**",
            "",
            "| Severity | Count |",
            "|---|---|",
        ]
        for sev, count in sorted(report["severity_distribution"].items()):
            lines.append(f"| {sev} | {count} |")
        lines += ["", "## Findings", ""]
        for f in report["findings"]:
            lines += [
                f"### {f['vulnerability']} ({f['severity']})",
                f"- Affected: `{f['affected_url']}`",
                f"- Confidence: {f['confidence']} — classification: **{f['classification']}**",
                f"- Evidence: `{(f.get('evidence') or '').strip()[:200]}`",
                f"- Remediation: {(f.get('solution') or '').strip()[:400]}",
                "",
            ]
        if not report["findings"]:
            lines.append("_No alerts raised by the baseline scan._")
        (self.root.parent / "reports" / "security-summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
