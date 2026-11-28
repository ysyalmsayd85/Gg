"""Infrastructure Agent — Docker, service availability, disk/CPU/RAM monitoring."""

from __future__ import annotations

import json
import shutil

from .base import BaseAgent, AgentResult


SERVICES = [
    ("frontend", 3000),
    ("backend_api", 8000),
    ("grafana", 3001),
    ("prometheus", 9091),
    ("pyroscope", 4040),
    ("loki", 3100),
    ("tempo", 3200),
    ("zap", 8081),
]


class InfrastructureAgent(BaseAgent):
    name = "infrastructure"
    description = "Docker/container health, service availability, resource monitoring"

    def run(self) -> AgentResult:
        t0 = self._start()
        docker = self.which("docker")
        services = {name: {"port": port, "up": self.port_open("localhost", port)} for name, port in SERVICES}

        containers: list[dict] = []
        docker_ok = False
        if docker:
            info = self.run_cmd([docker, "info", "--format", "{{.ServerVersion}}"], timeout=20)
            docker_ok = info["ok"]
            if docker_ok:
                ps = self.run_cmd(
                    [docker, "ps", "--format", "{{.Names}}\t{{.Image}}\t{{.Status}}"], timeout=20
                )
                for line in ps["stdout"].splitlines():
                    parts = line.split("\t")
                    if len(parts) >= 3:
                        containers.append({"name": parts[0], "image": parts[1], "status": parts[2]})
                stats = self.run_cmd(
                    [docker, "stats", "--no-stream", "--format",
                     "{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}"],
                    timeout=30,
                )
                self.write_raw("docker-stats.txt", stats["stdout"] + "\n" + stats["stderr"])

        usage = shutil.disk_usage("/workspaces")
        disk = {
            "total_gb": round(usage.total / 1e9, 1),
            "used_gb": round(usage.used / 1e9, 1),
            "free_gb": round(usage.free / 1e9, 1),
            "used_pct": round(usage.used / usage.total * 100, 1),
        }
        load = []
        try:
            load = [float(x) for x in open("/proc/loadavg", encoding="utf-8").read().split()[:3]]
        except OSError:
            pass

        report = {
            "agent": self.name,
            "generated_at": self.result.started_at,
            "docker": {"available": bool(docker), "daemon_reachable": docker_ok},
            "containers": containers,
            "services": services,
            "disk": disk,
            "load_average": load,
            "healthy_services": [k for k, v in services.items() if v["up"]],
            "unavailable_services": [k for k, v in services.items() if not v["up"]],
        }
        self.write_report("infrastructure-report.json", report)

        md = [
            "# Infrastructure Report",
            "",
            f"> Generated: {report['generated_at']} by the Infrastructure Agent.",
            "",
            "## Docker",
            f"- CLI available: {bool(docker)}",
            f"- Daemon reachable: {docker_ok}",
            "",
            "### Containers",
            "",
            "| Name | Image | Status |",
            "|---|---|---|",
        ]
        for c in containers:
            md.append(f"| `{c['name']}` | `{c['image']}` | {c['status']} |")
        if not containers:
            md.append("| _none running_ | | |")
        md += [
            "",
            "## Services",
            "",
            "| Service | Port | Up |",
            "|---|---|---|",
        ]
        for name, info in services.items():
            md.append(f"| {name} | {info['port']} | {'yes' if info['up'] else 'no'} |")
        md += [
            "",
            "## Host resources",
            f"- Disk (`/workspaces`): {disk['used_gb']}/{disk['total_gb']} GB used ({disk['used_pct']}%)",
            f"- Load average: {load}",
            "",
            "## Findings",
            f"- Healthy services: {', '.join(report['healthy_services']) or 'none'}",
            f"- Unavailable services: {', '.join(report['unavailable_services']) or 'none'}",
        ]
        (self.root.parent / "reports" / "infrastructure-report.md").write_text("\n".join(md) + "\n", encoding="utf-8")
        (self.root / "reports" / "infrastructure-report.md").write_text("\n".join(md) + "\n", encoding="utf-8")

        self.result.status = "pass"
        self.result.summary = (
            f"Docker {'reachable' if docker_ok else 'unavailable'}; "
            f"{len(report['healthy_services'])}/{len(services)} services up; "
            f"disk {disk['used_pct']}% used."
        )
        self.result.metrics = {
            "containers": len(containers),
            "healthy_services": report["healthy_services"],
            "disk_used_pct": disk["used_pct"],
        }
        return self._finish(t0)
