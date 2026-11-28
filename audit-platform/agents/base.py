"""Shared base classes and helpers for audit agents.

Every agent is a real executable unit: it performs work, collects evidence, and
writes both raw output and a structured JSON result. Results never claim success
for work that did not actually run.
"""

from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def platform_root() -> Path:
    """Absolute path to audit-platform/."""
    return Path(__file__).resolve().parents[1]


def workspace_root() -> Path:
    return platform_root().parent


def load_config() -> dict[str, Any]:
    cfg_path = platform_root() / "config" / "audit.config.json"
    with cfg_path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def ensure_dirs() -> None:
    root = platform_root()
    for sub in ("reports", "raw", "screenshots", "logs", "data"):
        (root / sub).mkdir(parents=True, exist_ok=True)


@dataclass
class AgentResult:
    """Structured result returned by every agent."""

    agent: str
    status: str  # pass | fail | blocked | skipped
    summary: str
    started_at: str = field(default_factory=utc_now)
    finished_at: str = ""
    duration_seconds: float = 0.0
    findings: list[dict[str, Any]] = field(default_factory=list)
    metrics: dict[str, Any] = field(default_factory=dict)
    evidence: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return {
            "agent": self.agent,
            "status": self.status,
            "summary": self.summary,
            "started_at": self.started_at,
            "finished_at": self.finished_at or utc_now(),
            "duration_seconds": round(self.duration_seconds, 3),
            "findings": self.findings,
            "metrics": self.metrics,
            "evidence": self.evidence,
            "errors": self.errors,
        }


class BaseAgent:
    """Base class for all agents."""

    name = "base"
    description = ""

    def __init__(self, config: dict[str, Any] | None = None) -> None:
        self.config = config or load_config()
        self.root = platform_root()
        ensure_dirs()
        self.result = AgentResult(agent=self.name, status="skipped", summary="not run")

    # ---- helpers -------------------------------------------------------
    def _start(self) -> float:
        self.result.started_at = utc_now()
        return time.monotonic()

    def _finish(self, t0: float) -> AgentResult:
        self.result.duration_seconds = time.monotonic() - t0
        self.result.finished_at = utc_now()
        return self.result

    def write_raw(self, filename: str, content: str | bytes) -> str:
        path = self.root / "raw" / filename
        path.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(content, bytes):
            path.write_bytes(content)
        else:
            path.write_text(content, encoding="utf-8")
        rel = str(path.relative_to(self.root))
        self.result.evidence.append(rel)
        return rel

    def write_report(self, filename: str, data: Any) -> str:
        path = self.root / "reports" / filename
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
        return str(path.relative_to(self.root))

    @staticmethod
    def run_cmd(
        args: list[str], timeout: int = 120, cwd: str | Path | None = None
    ) -> dict[str, Any]:
        try:
            proc = subprocess.run(
                args,
                capture_output=True,
                text=True,
                timeout=timeout,
                cwd=str(cwd) if cwd else None,
            )
            return {
                "ok": proc.returncode == 0,
                "returncode": proc.returncode,
                "stdout": proc.stdout[-20000:],
                "stderr": proc.stderr[-20000:],
            }
        except FileNotFoundError:
            return {"ok": False, "returncode": None, "stdout": "", "stderr": "command not found"}
        except subprocess.TimeoutExpired:
            return {"ok": False, "returncode": None, "stdout": "", "stderr": "timeout"}

    @staticmethod
    def http_request(
        url: str,
        method: str = "GET",
        headers: dict[str, str] | None = None,
        body: bytes | None = None,
        timeout: float = 15.0,
    ) -> dict[str, Any]:
        req = urllib.request.Request(url, data=body, method=method, headers=headers or {})
        started = time.monotonic()
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                payload = resp.read()
                return {
                    "ok": True,
                    "status": resp.status,
                    "headers": dict(resp.headers.items()),
                    "body": payload[:200000].decode("utf-8", errors="replace"),
                    "latency_ms": round((time.monotonic() - started) * 1000, 1),
                }
        except urllib.error.HTTPError as exc:
            payload = exc.read() if hasattr(exc, "read") else b""
            return {
                "ok": False,
                "status": exc.code,
                "headers": dict(exc.headers.items()) if exc.headers else {},
                "body": payload[:200000].decode("utf-8", errors="replace"),
                "latency_ms": round((time.monotonic() - started) * 1000, 1),
            }
        except Exception as exc:  # noqa: BLE001 - network failures are data
            return {
                "ok": False,
                "status": None,
                "headers": {},
                "body": "",
                "error": str(exc),
                "latency_ms": round((time.monotonic() - started) * 1000, 1),
            }

    @staticmethod
    def port_open(host: str, port: int, timeout: float = 1.0) -> bool:
        try:
            with socket.create_connection((host, port), timeout=timeout):
                return True
        except OSError:
            return False

    @staticmethod
    def which(tool: str) -> str | None:
        return shutil.which(tool)

    @staticmethod
    def env_flag(name: str, default: bool = False) -> bool:
        val = os.environ.get(name)
        if val is None:
            return default
        return val.strip().lower() in {"1", "true", "yes", "on"}

    def run(self) -> AgentResult:  # pragma: no cover - overridden
        raise NotImplementedError
