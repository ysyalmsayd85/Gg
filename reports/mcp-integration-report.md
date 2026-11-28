# MCP Integration Report

> Generated: 2026-11-28 · OpenCode 1.19.6 · re-verified after installation

## Summary

| Server | Type | Registered | Connected | Tools | Browser launch |
|---|---|---|---|---|---|
| Playwright MCP | local (stdio) | yes | **yes (verified)** | 24 | **yes** (Chromium) |

No pre-existing MCP servers were present; none were removed or modified. The
existing `$schema` key was preserved. The AI model/provider was not changed.

## Configuration

File: `~/.config/opencode/opencode.jsonc`

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "playwright": {
      "type": "local",
      "command": [
        "npx", "-y", "@playwright/mcp@0.0.34",
        "--headless", "--no-sandbox", "--isolated"
      ],
      "enabled": true,
      "environment": {}
    }
  }
}
```

- `type: local` — OpenCode spawns the server over stdio.
- Version pinned to `0.0.34` (the version installed in `audit-platform/`) so the
  server and its browser revision are reproducible instead of floating on `@latest`.
- `--headless --no-sandbox` — required in this containerized Codespace.
- `--isolated` — in-memory profile per session (no stale cookies between audits).

## Verification (real JSON-RPC handshake, not assumed)

A stdio JSON-RPC client launched the exact configured command and drove the MCP
protocol:

1. `initialize` →
   `serverInfo: { name: "Playwright MCP Client Switcher", version: "0.0.34" }`.
2. `tools/list` → **24 tools**, including `browser_navigate`, `browser_snapshot`,
   `browser_click`, `browser_type`, `browser_take_screenshot`,
   `browser_console_messages`, `browser_network_requests`.
3. `tools/call browser_navigate {url: "about:blank"}` → succeeded
   (`Page URL: about:blank`).
4. `tools/call browser_close` → succeeded.

## Issue found and fixed

- `@playwright/mcp` pulls `playwright-core` 1.55 (Chromium build 1186) while
  `@playwright/test` is 1.52 (build 1169). The browser runner imports
  `playwright`, so only installing the 1.52 browser caused
  `Executable doesn't exist at .../chromium_headless_shell-1186`.
  `scripts/install-tools.sh` now also runs
  `node node_modules/playwright/cli.js install chromium`, and both builds are
  present.
- Playwright MCP defaults to the Chrome channel; `npx playwright install chrome`
  is included so the MCP server can launch a browser.

## Capabilities available to OpenCode

Real browser automation: navigation, clicking, typing, form submission,
authentication flows, screenshots, console monitoring, network/failed-request
monitoring, responsive viewport testing, and reproducible browser tests.

## Required action

OpenCode loads MCP config at startup and does not hot-reload it. **Quit and
restart OpenCode** so the `playwright` server is picked up in the running session.
