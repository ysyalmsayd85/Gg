#!/usr/bin/env bash
# Stop everything the audit platform started (does not touch user application data).
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

log() { printf '\n\033[1m== %s ==\033[0m\n' "$*"; }

for pidfile in logs/backend-api.pid logs/frontend.pid; do
  if [ -f "$pidfile" ]; then
    PID="$(cat "$pidfile" 2>/dev/null || true)"
    if [ -n "${PID:-}" ] && kill -0 "$PID" 2>/dev/null; then
      log "Stopping $(basename "$pidfile" .pid) (pid $PID)"
      # The launcher uses setsid, so PID is the process-group leader.
      kill -- -"$PID" 2>/dev/null || kill "$PID" 2>/dev/null || true
    fi
    rm -f "$pidfile"
  fi
done

if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  log "Stopping audit containers"
  docker compose -f docker-compose.audit.yml --profile monitoring --profile security --profile tracing --profile containers down \
    2>/dev/null || true
  BE="$ROOT/../Bayan-backend-main"
  if [ -f "$ROOT/config/.env.audit" ]; then
    ( cd "$BE" && docker compose \
        -f docker-compose.yml \
        -f "$ROOT/docker/backend-infra.override.yml" \
        --env-file "$ROOT/config/.env.audit" stop postgres redis 2>/dev/null ) || true
  fi
fi

log "Done"
