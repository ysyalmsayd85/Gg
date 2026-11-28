#!/usr/bin/env python3
"""Generate importable Grafana dashboard JSON files for the audit platform.

Panels query real Prometheus metric names (node-exporter, cadvisor, and the
backend's prometheus-client). Metrics that are not scraped simply render "No
data" in Grafana — nothing is fabricated.
"""

from __future__ import annotations

import json
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "dashboards" / "grafana"
OUT.mkdir(parents=True, exist_ok=True)

PROM = {"type": "prometheus", "uid": "prometheus"}


def panel(pid: int, title: str, expr: str, unit: str = "short", kind: str = "timeseries",
          x: int = 0, y: int = 0, w: int = 12, h: int = 8, desc: str = "") -> dict:
    p = {
        "id": pid,
        "type": kind,
        "title": title,
        "description": desc,
        "gridPos": {"h": h, "w": w, "x": x, "y": y},
        "datasource": PROM,
        "targets": [{"refId": "A", "expr": expr, "legendFormat": "{{instance}}"}],
        "fieldConfig": {"defaults": {"unit": unit}, "overrides": []},
        "options": {},
    }
    if kind == "stat":
        p["options"] = {"reduceOptions": {"calcs": ["lastNotNull"]}, "colorMode": "value"}
    return p


def text_panel(pid: int, title: str, content: str, x=0, y=0, w=24, h=6) -> dict:
    return {
        "id": pid, "type": "text", "title": title, "gridPos": {"h": h, "w": w, "x": x, "y": y},
        "options": {"mode": "markdown", "content": content},
    }


def dashboard(uid: str, title: str, panels: list[dict], tags: list[str]) -> dict:
    return {
        "uid": uid,
        "title": title,
        "tags": ["bayan", "audit", *tags],
        "timezone": "browser",
        "schemaVersion": 39,
        "version": 1,
        "refresh": "30s",
        "time": {"from": "now-1h", "to": "now"},
        "templating": {"list": []},
        "panels": panels,
    }


DASHBOARDS = {
    "overall-system-health": dashboard(
        "bayan-overall-health", "Bayan — Overall System Health",
        [
            panel(1, "Host CPU %", '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)', "percent", "stat", 0, 0, 6, 6),
            panel(2, "Host RAM %", "(1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes) * 100", "percent", "stat", 6, 0, 6, 6),
            panel(3, "Disk used %", '(1 - node_filesystem_avail_bytes{fstype!~"tmpfs|overlay"} / node_filesystem_size_bytes{fstype!~"tmpfs|overlay"}) * 100', "percent", "stat", 12, 0, 6, 6),
            panel(4, "Running containers", 'count(container_last_seen{name!=""})', "short", "stat", 18, 0, 6, 6),
            panel(5, "CPU over time", '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)', "percent", x=0, y=6, w=12),
            panel(6, "RAM over time", "(1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes) * 100", "percent", x=12, y=6, w=12),
        ],
        ["health"],
    ),
    "cpu-monitoring": dashboard(
        "bayan-cpu", "Bayan — CPU Monitoring",
        [
            panel(1, "Host CPU utilisation", '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)', "percent"),
            panel(2, "CPU by mode", 'avg by(mode)(rate(node_cpu_seconds_total[5m])) * 100', "percent", x=12),
            panel(3, "Load average 1m", "node_load1", "short", x=0, y=8),
            panel(4, "Container CPU", 'sum by(name)(rate(container_cpu_usage_seconds_total{name!=""}[5m])) * 100', "percent", x=12, y=8),
        ],
        ["cpu"],
    ),
    "ram-monitoring": dashboard(
        "bayan-ram", "Bayan — RAM Monitoring",
        [
            panel(1, "Memory used %", "(1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes) * 100", "percent"),
            panel(2, "Memory available", "node_memory_MemAvailable_bytes", "bytes", x=12),
            panel(3, "Container working set", 'sum by(name)(container_memory_working_set_bytes{name!=""})', "bytes", x=0, y=8),
            panel(4, "Swap used", "node_memory_SwapTotal_bytes - node_memory_SwapFree_bytes", "bytes", x=12, y=8),
        ],
        ["ram"],
    ),
    "docker-container-monitoring": dashboard(
        "bayan-docker", "Bayan — Docker Container Monitoring",
        [
            panel(1, "Container CPU", 'sum by(name)(rate(container_cpu_usage_seconds_total{name!=""}[5m])) * 100', "percent"),
            panel(2, "Container memory", 'sum by(name)(container_memory_working_set_bytes{name!=""})', "bytes", x=12),
            panel(3, "Container network RX", 'sum by(name)(rate(container_network_receive_bytes_total{name!=""}[5m]))', "Bps", x=0, y=8),
            panel(4, "Container network TX", 'sum by(name)(rate(container_network_transmit_bytes_total{name!=""}[5m]))', "Bps", x=12, y=8),
        ],
        ["docker"],
    ),
    "api-performance": dashboard(
        "bayan-api-perf", "Bayan — API Performance",
        [
            panel(1, "Request rate", "sum(rate(http_requests_total[5m]))", "reqps"),
            panel(2, "Response time p95", "histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))", "s", x=12),
            panel(3, "In-flight requests", "http_requests_in_progress", "short", x=0, y=8),
            panel(4, "CPU during API load", '100 - (avg(rate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)', "percent", x=12, y=8),
        ],
        ["api", "performance"],
    ),
    "request-latency": dashboard(
        "bayan-latency", "Bayan — Request Latency",
        [
            panel(1, "p50", "histogram_quantile(0.50, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))", "s"),
            panel(2, "p90", "histogram_quantile(0.90, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))", "s", x=12),
            panel(3, "p95", "histogram_quantile(0.95, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))", "s", x=0, y=8),
            panel(4, "p99", "histogram_quantile(0.99, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))", "s", x=12, y=8),
        ],
        ["latency"],
    ),
    "error-rates": dashboard(
        "bayan-errors", "Bayan — Error Rates",
        [
            panel(1, "5xx ratio", 'sum(rate(http_requests_total{status=~"5.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.0001)', "percentunit"),
            panel(2, "4xx ratio", 'sum(rate(http_requests_total{status=~"4.."}[5m])) / clamp_min(sum(rate(http_requests_total[5m])), 0.0001)', "percentunit", x=12),
            panel(3, "Errors by status", 'sum by(status)(rate(http_requests_total{status=~"[45].."}[5m]))', "reqps", x=0, y=8),
        ],
        ["errors"],
    ),
    "throughput": dashboard(
        "bayan-throughput", "Bayan — Throughput",
        [
            panel(1, "Requests / sec", "sum(rate(http_requests_total[5m]))", "reqps"),
            panel(2, "Requests by path", "sum by(path)(rate(http_requests_total[5m]))", "reqps", x=12),
            panel(3, "Network throughput", "sum(rate(node_network_transmit_bytes_total[5m]))", "Bps", x=0, y=8),
        ],
        ["throughput"],
    ),
    "concurrent-users": dashboard(
        "bayan-concurrency", "Bayan — Concurrent Users",
        [
            panel(1, "In-flight requests", "http_requests_in_progress", "short"),
            panel(2, "Active sessions (backend metric)", "sum(active_sessions)", "short", x=12,
                  desc="Requires the backend to export an active_sessions gauge."),
            panel(3, "k6 VUs (from k6 run)", "k6_vus", "short", x=0, y=8,
                  desc="Available only if k6 remote-write is configured."),
        ],
        ["concurrency"],
    ),
    "memory-growth": dashboard(
        "bayan-memory-growth", "Bayan — Memory Growth",
        [
            panel(1, "Backend RSS", 'process_resident_memory_bytes{job="bayan-backend"}', "bytes"),
            panel(2, "Container memory growth", 'sum by(name)(container_memory_working_set_bytes{name!=""})', "bytes", x=12),
            panel(3, "Go/Python GC (if exported)", "rate(process_gc_collections_total[5m])", "short", x=0, y=8),
        ],
        ["memory"],
    ),
    "database-performance": dashboard(
        "bayan-database", "Bayan — Database Performance",
        [
            panel(1, "DB transactions", "rate(pg_stat_database_xact_commit[5m])", "short",
                  desc="Requires a postgres exporter; not scraped by default."),
            panel(2, "Active connections", "pg_stat_activity_count", "short", x=12,
                  desc="Requires a postgres exporter."),
            text_panel(3, "Database findings",
                       "Slow-query / connection-pool evidence is produced by the API and "
                       "infrastructure agents and written to `reports/database-performance-report.md`. "
                       "Add a postgres exporter to populate live DB panels.", y=8),
        ],
        ["database"],
    ),
    "security-findings": dashboard(
        "bayan-security", "Bayan — Security Findings",
        [
            text_panel(1, "OWASP ZAP findings",
                       "Security findings are produced by `agents/security_agent.py` and stored in "
                       "`reports/security-report.json` and `reports/security-summary.md`. "
                       "ZAP alerts are not exported as Prometheus metrics by default; use the "
                       "unified dashboard for severity distribution.", h=8),
        ],
        ["security"],
    ),
    "test-execution-status": dashboard(
        "bayan-tests", "Bayan — Test Execution Status",
        [
            text_panel(1, "Latest audit run",
                       "Per-agent status, pass/fail counts, coverage and screenshots are shown in "
                       "the unified dashboard at `audit-platform/dashboards/index.html`. "
                       "Machine-readable results: `audit-platform/data/agent-results.json`.", h=8),
        ],
        ["tests"],
    ),
}


def main() -> None:
    for name, dash in DASHBOARDS.items():
        path = OUT / f"{name}.json"
        path.write_text(json.dumps(dash, indent=2), encoding="utf-8")
        print(f"wrote {path.relative_to(OUT.parents[1])}")
    print(f"{len(DASHBOARDS)} dashboards generated")


if __name__ == "__main__":
    main()
