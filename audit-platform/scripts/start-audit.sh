#!/usr/bin/env bash
# Start the audit infrastructure (monitoring + optional target runtime).
# Usage: ./start-audit.sh [--with-app] [--security]
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
export PATH="$ROOT/.tools/bin:$HOME/.local/bin:$PATH"

WITH_APP=0
WITH_SECURITY=0
for arg in "$@"; do
  case "$arg" in
    --with-app) WITH_APP=1 ;;
    --security) WITH_SECURITY=1 ;;
    *) echo "unknown flag: $arg"; exit 2 ;;
  esac
done

log()  { printf '\n\033[1m== %s ==\033[0m\n' "$*"; }
ok()   { printf '  \033[32mOK\033[0m   %s\n' "$*"; }
warn() { printf '  \033[33mWARN\033[0m %s\n' "$*"; }

if ! command -v docker >/dev/null 2>&1 || ! docker info >/dev/null 2>&1; then
  warn "Docker daemon unavailable — monitoring stack cannot start."
else
  log "Starting monitoring stack (Prometheus, Grafana, Loki, Pyroscope, node-exporter)"
  docker compose -f docker-compose.audit.yml --profile monitoring --profile containers up -d \
    && ok "monitoring stack up (incl. cAdvisor)" || warn "monitoring stack failed (see docker compose logs)"

  if [ "$WITH_SECURITY" = "1" ]; then
    log "Starting ZAP daemon (profile: security)"
    docker compose -f docker-compose.audit.yml --profile security up -d \
      && ok "ZAP daemon up on :8081" || warn "ZAP failed to start"
  fi
fi

if [ "$WITH_APP" = "1" ]; then
  log "Starting isolated target runtime"
  ENV_FILE="$ROOT/config/.env.audit"
  if [ ! -f "$ENV_FILE" ]; then
    cp "$ROOT/config/.env.audit.example" "$ENV_FILE"
    warn "created $ENV_FILE from template (local-only placeholder secrets)"
  fi
  BE="$ROOT/../Bayan-backend-main"
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    log "PostgreSQL + Redis (isolated, host ports published via audit override)"
    ( cd "$BE" && docker compose \
        -f docker-compose.yml \
        -f "$ROOT/docker/backend-infra.override.yml" \
        --env-file "$ENV_FILE" up -d postgres redis ) \
      && ok "postgres + redis up" || warn "postgres/redis failed"
  fi
  if command -v uv >/dev/null 2>&1; then
    if [ ! -x "$BE/.venv/bin/python" ]; then
      log "Creating backend venv (uv sync)"
      ( cd "$BE" && { [ -x /usr/bin/python3.12 ] && uv sync --python /usr/bin/python3.12 --frozen || uv sync --frozen; } ) \
        && ok "backend venv ready" || warn "backend venv sync failed"
    fi
    log "Backend API (:8000) via uv"
    ( cd "$BE" && set -a && . "$ENV_FILE" && set +a && \
      setsid bash -c 'exec uv run python -m entrypoints.api_main' </dev/null \
        >"$ROOT/logs/backend-api.log" 2>&1 & echo $! >"$ROOT/logs/backend-api.pid" ) \
      && ok "backend launch requested (logs/backend-api.log)" || warn "backend launch failed"
  else
    warn "uv missing — backend not started (run scripts/install-tools.sh)"
  fi
  FE="$ROOT/../Bayan-frontend-main"
  if [ ! -d "$FE/node_modules" ] && command -v pnpm >/dev/null 2>&1; then
    log "Installing frontend dependencies (pnpm)"
    ( cd "$FE" && pnpm install --frozen-lockfile ) && ok "frontend deps installed" || warn "pnpm install failed"
  fi
  if [ ! -f "$FE/.env.local" ] && [ -f "$FE/.env.example" ]; then
    cp "$FE/.env.example" "$FE/.env.local"
    warn "created $FE/.env.local from .env.example"
  fi
  if [ -d "$FE/node_modules" ]; then
    log "Frontend (:3000) via pnpm dev"
    ( cd "$FE" && setsid bash -c 'exec pnpm dev' </dev/null \
        >"$ROOT/logs/frontend.log" 2>&1 & echo $! >"$ROOT/logs/frontend.pid" ) \
      && ok "frontend launch requested (logs/frontend.log)" || warn "frontend launch failed"
  else
    warn "frontend node_modules missing — run 'pnpm install' in Bayan-frontend-main to start it"
  fi
fi

log "Service check"
for hp in 3000 8000 3001 9091 3100 4040 8081; do
  if (exec 3<>/dev/tcp/127.0.0.1/$hp) 2>/dev/null; then exec 3>&-; ok "port $hp up"; else warn "port $hp down"; fi
done
echo
echo "Grafana:    http://localhost:3001 (admin / audit-admin)"
echo "Prometheus: http://localhost:9091"
echo "Pyroscope:  http://localhost:4040"
echo "Loki:       http://localhost:3100"
