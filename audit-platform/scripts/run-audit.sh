#!/usr/bin/env bash
# Run the multi-agent audit. Safe/passive by default.
# Usage: ./run-audit.sh [--only agent ...] [--active-scan] [--heavy-load]
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
export PATH="$ROOT/.tools/bin:$HOME/.local/bin:$PATH"

ONLY=()
for arg in "$@"; do
  case "$arg" in
    --active-scan) export ALLOW_ACTIVE_SCAN=1 ;;
    --heavy-load)  export ALLOW_HEAVY_LOAD=1 ;;
    --only)        shift; ONLY=(--only "$@"); break ;;
    *) echo "unknown flag: $arg"; exit 2 ;;
  esac
done

# Prefer an isolated venv; fall back to system python.
PY="python3"
if [ -x "$ROOT/.venv/bin/python" ]; then PY="$ROOT/.venv/bin/python"; fi

exec "$PY" -m agents.orchestrator "${ONLY[@]}"
