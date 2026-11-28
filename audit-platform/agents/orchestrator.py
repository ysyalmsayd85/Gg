"""Orchestrator Agent — coordinates all audit agents and consolidates results.

Usage:
    python -m agents.orchestrator                # run everything
    python -m agents.orchestrator --only discovery browser_qa
    python -m agents.orchestrator --list
"""

from __future__ import annotations

import argparse
import json
import sys
import traceback
from datetime import datetime, timezone

from .api_testing_agent import APITestingAgent
from .base import BaseAgent, load_config, platform_root, utc_now
from .browser_qa_agent import BrowserQAAgent
from .discovery_agent import DiscoveryAgent
from .infrastructure_agent import InfrastructureAgent
from .memory_profiling_agent import MemoryProfilingAgent
from .performance_agent import PerformanceAgent
from .reporting_agent import ReportingAgent
from .security_agent import SecurityAgent

AGENT_CLASSES: list[type[BaseAgent]] = [
    DiscoveryAgent,
    InfrastructureAgent,
    BrowserQAAgent,
    APITestingAgent,
    SecurityAgent,
    PerformanceAgent,
    MemoryProfilingAgent,
    ReportingAgent,
]

# Reporting must run last regardless of the order requested.
RUN_ORDER = [c.name for c in AGENT_CLASSES if c.name != "reporting"] + ["reporting"]


def _log(line: str) -> None:
    ts = datetime.now(timezone.utc).isoformat(timespec="seconds")
    msg = f"[{ts}] {line}"
    print(msg, flush=True)
    log_path = platform_root() / "logs" / "orchestrator.log"
    log_path.parent.mkdir(parents=True, exist_ok=True)
    with log_path.open("a", encoding="utf-8") as fh:
        fh.write(msg + "\n")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Bayan autonomous audit orchestrator")
    parser.add_argument("--only", nargs="*", help="run only these agents")
    parser.add_argument("--list", action="store_true", help="list agents and exit")
    args = parser.parse_args(argv)

    if args.list:
        for c in AGENT_CLASSES:
            print(f"{c.name:20s} {c.description}")
        return 0

    config = load_config()
    selected = RUN_ORDER
    if args.only:
        requested = set(args.only)
        unknown = requested - set(RUN_ORDER)
        if unknown:
            print(f"Unknown agents: {sorted(unknown)}", file=sys.stderr)
            return 2
        # Always append reporting so consolidated deliverables are produced.
        selected = [n for n in RUN_ORDER if n in requested or n == "reporting"]

    classes = {c.name: c for c in AGENT_CLASSES}
    results: list[dict] = []
    results_path = platform_root() / "data" / "agent-results.json"
    results_path.parent.mkdir(parents=True, exist_ok=True)

    _log(f"Orchestrator starting: {selected}")
    for name in selected:
        cls = classes[name]
        _log(f"→ {name}: {cls.description}")
        try:
            agent = cls(config)
            result = agent.run().to_dict()
        except Exception as exc:  # noqa: BLE001 - never let one agent kill the run
            result = {
                "agent": name,
                "status": "fail",
                "summary": f"agent crashed: {exc}",
                "started_at": utc_now(),
                "finished_at": utc_now(),
                "duration_seconds": 0,
                "findings": [],
                "metrics": {},
                "evidence": [],
                "errors": [traceback.format_exc()[-2000:]],
            }
        results.append(result)
        results_path.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
        _log(f"  [{result['status']}] {result['summary']}")

    _log("Orchestrator complete.")
    print(json.dumps({r["agent"]: r["status"] for r in results}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
