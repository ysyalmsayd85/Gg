# MCP Integration Report

> Generated: 2026-11-28 · OpenCode 1.19.6

## Summary

| Server | Type | Registered | Connected | Tools | Browser launch |
|---|---|---|---|---|---|
| Playwright MCP | local (stdio) | yes | **yes (verified)** | 25 | **yes** (Chrome 158) |

No pre-existing MCP servers were present; none were removed or modified. The
existing `$schema` key was preserved.

## Configuration

File: `~/.config/opencode/opencode.jsonc`

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "playwright": {
      "type": "local",
      "command": [
        "npx", "-y", "@playwright/mcp@latest",
        "--headless", "--no-sandbox", "--isolated"
      ],
      "enabled": true,
      "environment": {}
    }
  }
}
```

- `type: local` — opencode spawns the server over stdio.
- `--headless --no-sandbox` — required in this containerized Codespace.
- `--isolated` — in-memory profile per session (no stale cookies between audits).
- Model/provider settings were **not** changed.

## Verification (real handshake, not assumed)

A JSON-RPC client was used to launch the exact configured command and drive the
MCP protocol:

1. `initialize` → `protocolVersion: 2024-11-05`,
   `serverInfo: { name: "Playwright", version: "1.66.0-alpha-2026-11-18" }`.
2. `tools/list` → **25 tools**, including `browser_navigate`,
   `browser_snapshot`, `browser_click`, `browser_type`, `browser_take_screenshot`,
   `browser_console_messages`, `browser_network_requests`.
3. `tools/call browser_navigate {url: "about:blank"}` → succeeded
   (`Page URL: about:blank`, snapshot returned).
4. `tools/call browser_close` → succeeded.

### Issue found and fixed
The first navigation attempt failed with:
`Chromium distribution 'chrome' is not found at /opt/google/chrome/chrome`.
Playwright MCP defaults to the **Chrome channel**. Resolved by installing it:

```sh
npx playwright install chrome   # installed Google Chrome 158.0.8127.88
```

`scripts/install-tools.sh` now installs both bundled Chromium (for
`@playwright/test`) and the Chrome channel (for Playwright MCP).

## Capabilities available to OpenCode

Real browser automation: navigation, clicking, typing, form submission,
authentication flows, screenshots, console monitoring, network/failed-request
monitoring, responsive viewport testing, and reproducible browser tests.

## Required action

OpenCode loads MCP config at startup and does not hot-reload it. **Quit and
restart OpenCode** so the `playwright` server is picked up in the running session.
