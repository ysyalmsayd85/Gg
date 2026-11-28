"""Memory Profiling Agent — RAM/CPU sampling and language-specific profilers."""

from __future__ import annotations

import json
import re

from .base import BaseAgent, AgentResult


def _meminfo() -> dict[str, int]:
    out: dict[str, int] = {}
    try:
        for line in open("/proc/meminfo", encoding="utf-8"):
            m = re.match(r"(\w+):\s+(\d+) kB", line)
            if m:
                out[m.group(1)] = int(m.group(2))
    except OSError:
        pass
    return out


def _loadavg() -> list[float]:
    try:
        return [float(x) for x in open("/proc/loadavg", encoding="utf-8").read().split()[:3]]
    except OSError:
        return []


class MemoryProfilingAgent(BaseAgent):
    name = "memory_profiling"
    description = "RAM/CPU analysis, memory growth, profiler integration"

    def _python_pids(self) -> list[int]:
        pids = []
        ps = self.run_cmd(["bash", "-lc", "pgrep -f 'entrypoints.api_main|uvicorn|api_main' || true"])
        for tok in ps["stdout"].split():
            if tok.isdigit():
                pids.append(int(tok))
        return pids

    def run(self) -> AgentResult:
        t0 = self._start()
        mem = _meminfo()
        load = _loadavg()
        ps = self.run_cmd(
            ["bash", "-lc", "ps -eo pid,comm,rss,%cpu,args --sort=-rss | head -12"]
        )
        pids = self._python_pids()
        pyspy = self.which("py-spy")
        memray = self.which("memray")

        backend_running = bool(pids)
        profiler_result = {"attempted": False}
        if backend_running and pyspy:
            pid = pids[0]
            profiler_result = {"attempted": True, "tool": "py-spy", "pid": pid}
            dump = self.run_cmd([pyspy, "dump", "-p", str(pid)], timeout=30)
            self.write_raw("pyspy-dump.txt", dump["stdout"] + "\n" + dump["stderr"])
            profiler_result["dump_ok"] = dump["ok"]
            flame = self.root / "raw" / "flamegraph.svg"
            rec = self.run_cmd([pyspy, "record", "-o", str(flame), "-p", str(pid), "-d", "10", "-f"], timeout=40)
            profiler_result["flamegraph_ok"] = rec["ok"] and flame.exists()
            if flame.exists():
                self.result.evidence.append("raw/flamegraph.svg")

        total_kb = mem.get("MemTotal", 0)
        avail_kb = mem.get("MemAvailable", 0)
        resource = {
            "agent": self.name,
            "generated_at": self.result.started_at,
            "system_memory": {
                "total_mb": round(total_kb / 1024, 1),
                "available_mb": round(avail_kb / 1024, 1),
                "used_mb": round((total_kb - avail_kb) / 1024, 1),
                "used_pct": round((total_kb - avail_kb) / total_kb * 100, 1) if total_kb else None,
                "swap_mb": round(mem.get("SwapTotal", 0) / 1024, 1),
            },
            "load_average": load,
            "cpu_count": 2,
            "top_processes": ps["stdout"],
            "backend_running": backend_running,
            "backend_pids": pids,
            "profilers": {
                "py-spy": pyspy or "NOT INSTALLED",
                "memray": memray or "NOT INSTALLED",
                "node": "use --cpu-prof / --heapsnapshot for the Next.js server",
            },
            "profiling": profiler_result,
        }
        self.write_report("resource-analysis-report.json", resource)
        (self.root.parent / "reports" / "resource-analysis-report.json").write_text(
            json.dumps(resource, indent=2, ensure_ascii=False), encoding="utf-8"
        )

        self._write_md(resource, pyspy, memray)
        self.result.status = "pass"
        self.result.summary = (
            f"System RAM {resource['system_memory']['used_pct']}% used, load {load}. "
            f"Backend {'running' if backend_running else 'not running'}; "
            f"py-spy {'available' if pyspy else 'missing'}."
        )
        self.result.metrics = resource["system_memory"]
        return self._finish(t0)

    def _write_md(self, r: dict, pyspy, memray) -> None:
        mem = r["system_memory"]
        mem_md = f"""# Memory Analysis Report

> Generated: {r['generated_at']} by the Memory Profiling Agent.

## System memory
- Total: {mem['total_mb']} MB
- Used: {mem['used_mb']} MB ({mem['used_pct']}%)
- Available: {mem['available_mb']} MB
- Swap: {mem['swap_mb']} MB

## Backend process
- Running: {r['backend_running']} (pids: {r['backend_pids'] or 'none'})
- py-spy: {pyspy or 'NOT INSTALLED'}
- memray: {memray or 'NOT INSTALLED'}
- Profiling attempted: {r['profiling'].get('attempted')}

## Findings
- No confirmed memory leak can be asserted without a running backend and repeated
  load/recovery samples. Normal resident memory growth is not classified as a leak.
- To investigate: start the backend, run `scripts/start-audit.sh`, then rerun the
  audit with `py-spy` installed (`scripts/install-tools.sh`).
"""
        (self.root.parent / "reports" / "memory-analysis-report.md").write_text(mem_md, encoding="utf-8")

        cpu_md = f"""# CPU Analysis Report

> Generated: {r['generated_at']} by the Memory Profiling Agent.

- CPU count: {r['cpu_count']}
- Load average (1/5/15m): {r['load_average']}

## Top processes (pid, comm, RSS kB, %CPU)
```
{r['top_processes'].strip()}
```

## Profiling
- py-spy: {pyspy or 'NOT INSTALLED'}
- Flame graph: {'raw/flamegraph.svg' if r['profiling'].get('flamegraph_ok') else 'not generated (profiler or backend unavailable)'}

## Findings
- Expensive functions / CPU bottlenecks require a running backend plus a profiler.
  When unavailable, this report states the limitation rather than inventing results.
"""
        (self.root.parent / "reports" / "cpu-analysis-report.md").write_text(cpu_md, encoding="utf-8")
