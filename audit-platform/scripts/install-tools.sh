#!/usr/bin/env bash
# Install / verify the external tools used by the audit platform.
# Idempotent. Each step is independent and reports FAILED without aborting.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TOOLS_BIN="$ROOT/.tools/bin"
mkdir -p "$TOOLS_BIN"
export PATH="$TOOLS_BIN:$HOME/.local/bin:$PATH"

log()  { printf '\n\033[1m== %s ==\033[0m\n' "$*"; }
ok()   { printf '  \033[32mOK\033[0m   %s\n' "$*"; }
warn() { printf '  \033[33mWARN\033[0m %s\n' "$*"; }
fail() { printf '  \033[31mFAIL\033[0m %s\n' "$*"; }

# ---------------------------------------------------------------- uv
log "uv (Python package manager)"
if command -v uv >/dev/null 2>&1; then
  ok "uv $(uv --version)"
else
  if curl -LsSf https://astral.sh/uv/install.sh | sh >/dev/null 2>&1; then
    export PATH="$HOME/.local/bin:$PATH"
    command -v uv >/dev/null 2>&1 && ok "uv $(uv --version)" || fail "uv installed but not on PATH"
  else
    fail "uv install"
  fi
fi

# ---------------------------------------------------------------- k6
log "k6 (load testing)"
if command -v k6 >/dev/null 2>&1; then
  ok "k6 $(k6 version)"
else
  K6_VER="v0.57.0"
  URL="https://github.com/grafana/k6/releases/download/${K6_VER}/k6-${K6_VER}-linux-amd64.tar.gz"
  if curl -fsSL "$URL" -o /tmp/k6.tgz && tar -xzf /tmp/k6.tgz -C /tmp; then
    cp "/tmp/k6-${K6_VER}-linux-amd64/k6" "$TOOLS_BIN/k6" && chmod +x "$TOOLS_BIN/k6" \
      && ok "k6 $($TOOLS_BIN/k6 version)" || fail "k6 install"
  else
    fail "k6 download ($URL)"
  fi
fi

# ---------------------------------------------------------------- Python profilers
log "Python profilers (py-spy, memray)"
for pkg in py-spy memray; do
  if command -v "${pkg%%-*}" >/dev/null 2>&1 || command -v "$pkg" >/dev/null 2>&1; then
    ok "$pkg present"
  else
    if pip install --user "$pkg" >/tmp/pip-$pkg.log 2>&1; then
      ok "$pkg installed"
    else
      warn "$pkg could not be installed (see /tmp/pip-$pkg.log) — profiling will be marked unavailable"
    fi
  fi
done

# ---------------------------------------------------------------- Playwright + MCP
log "Playwright + Playwright MCP (npm)"
if command -v npm >/dev/null 2>&1; then
  ( cd "$ROOT" && npm install --no-audit --no-fund >/tmp/audit-npm.log 2>&1 ) \
    && ok "npm dependencies installed" || fail "npm install (see /tmp/audit-npm.log)"
  ( cd "$ROOT" && npx playwright install chromium >/tmp/audit-pw.log 2>&1 ) \
    && ok "Chromium installed" || warn "Chromium install issue (see /tmp/audit-pw.log)"
  # @playwright/mcp pulls a newer playwright-core than @playwright/test; install
  # that revision too so the browser runner (which imports playwright) can launch.
  ( cd "$ROOT" && node node_modules/playwright/cli.js install chromium >>/tmp/audit-pw.log 2>&1 ) \
    && ok "Playwright core Chromium installed" || warn "Playwright core Chromium issue (see /tmp/audit-pw.log)"
  # Playwright MCP uses the Chrome channel by default; install it so MCP can launch.
  ( cd "$ROOT" && npx playwright install chrome >>/tmp/audit-pw.log 2>&1 ) \
    && ok "Chrome channel installed (for Playwright MCP)" || warn "Chrome channel install issue (see /tmp/audit-pw.log)"
else
  fail "npm not available"
fi

# ---------------------------------------------------------------- OWASP ZAP image
log "OWASP ZAP image"
if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  if docker image inspect ghcr.io/zaproxy/zaproxy:stable >/dev/null 2>&1; then
    ok "ZAP image present"
  elif docker pull ghcr.io/zaproxy/zaproxy:stable >/tmp/audit-zap-pull.log 2>&1; then
    ok "ZAP image pulled"
  else
    fail "ZAP image pull (see /tmp/audit-zap-pull.log)"
  fi
else
  fail "Docker daemon unavailable — ZAP cannot run"
fi

# ---------------------------------------------------------------- summary
log "Versions"
for t in node npm npx uv k6 py-spy memray docker java; do
  if command -v "$t" >/dev/null 2>&1; then printf '  %-10s %s\n' "$t" "$(command -v "$t")"; else printf '  %-10s MISSING\n' "$t"; fi
done
echo
echo "Tool binaries installed to $TOOLS_BIN (scripts prepend this to PATH)."
