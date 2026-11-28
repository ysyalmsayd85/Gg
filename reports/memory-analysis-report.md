# Memory Analysis Report

> Generated: 2026-11-28T19:43:32+00:00 by the Memory Profiling Agent.

## System memory
- Total: 7941.3 MB
- Used: 4060.1 MB (51.1%)
- Available: 3881.2 MB
- Swap: 0.0 MB

## Backend process
- Running: True (pids: [19864, 19869, 41258])
- py-spy: /home/codespace/.local/bin/py-spy
- memray: /home/codespace/.local/bin/memray
- Profiling attempted: True

## Findings
- No confirmed memory leak can be asserted without a running backend and repeated
  load/recovery samples. Normal resident memory growth is not classified as a leak.
- To investigate: start the backend, run `scripts/start-audit.sh`, then rerun the
  audit with `py-spy` installed (`scripts/install-tools.sh`).
