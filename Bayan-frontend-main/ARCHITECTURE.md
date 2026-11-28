# Bayan Frontend — Architecture

This document describes the production-candidate structure of the Bayan frontend
(Next.js App Router + React + TypeScript + Zustand + Vitest). It is intended to
aid onboarding and to record the architectural decisions made during the
remediation work (see `BAYAN_FRONTEND_REMEDIATION_PLAN.md`).

## High-level layering

```
app/                 # Routes (server + client page shells). Each feature area has
                    # its own folder: /book, /reader, /library, /profile, /admin,
                    # /discover, /explore, /bayan, /billing, /publish, /author, ...
components/          # Presentational + feature components, grouped by domain
                    # (reader/, library/, discover/, admin/, bayab/, vocabulary/…)
lib/
  api/               # Typed API client wrappers (one file per resource), the
                    # shared axios instance (client.ts) and the contract registry
                    # (contracts.ts)
  hooks/             # Stateful React hooks (useReader, useDiscover, useProfile,
                    # useIsAdmin, useOnline, …)
  stores/            # Zustand stores (reader, book, discover, admin, chat, …)
  i18n/              # Locale dictionaries + RTL helpers (rtl.ts)
  feature-flags.ts   # Single source of truth for feature flags
  security/          # Server-side authz helpers (authz.ts)
  types/             # Shared domain types
```

## Key subsystems

### Reader (`components/reader`, `lib/hooks/use-reader.ts`)
Decomposed into focused pieces: `reader-toolbar`, `reader-settings` (rendered as
a bottom sheet on mobile), `notes-panel`, `bookmarks-panel`, `toc-drawer`,
`highlight-overlay`/`highlight-actions`, `translation-panel`/`translation-popup`,
`virtualized-paragraph-list`, `word-details-panel`/`word-details-sheet`,
`review-session`, `reading-progress`. A `useReaderUI` hook concentrates UI state.

Highlight anchors are sent to the backend via `POST /books/{id}/notes` (contract
`HIGHLIGHTS`); until the anchor schema is verified the hook reconciles server
notes with device-local anchors (`mergeLocalAnchors`).

### Chat (`lib/api/chat.ts`, `lib/hooks/use-ai-chat.ts`, `components/bayan/*`)
`sendMessageStream` streams from `POST /chat/send`. AI persona/context is carried
in `system_prompt` and a single attached book in `book` (contract `AI_BOOK_CONTEXT`).
Per-message edit/delete map to `PATCH`/`DELETE /chat/messages/{id}`.

### Admin (`components/admin`, `app/admin`)
The 13 system tabs are code-split via `components/admin/dynamic-tabs.tsx`
(`next/dynamic`) so they are not in the initial admin bundle. `admin-container.tsx`
is the shell.

### Discovery (`components/discover`, `lib/stores/discover-store.ts`)
`useDiscover` preloads book covers into the service worker cache and falls back
to dev fixtures when offline. When the network is unavailable the screen keeps
showing the last cached rows with a non-blocking offline notice (see
`components/discover/discover-screen.tsx`).

## Security posture (T4.1 / T4.3)

* **Tokens:** the access token lives in memory only (never `localStorage`).
  Refresh tokens are stored in `sessionStorage` as an interim mitigation; the
  target is an `httpOnly` `SameSite=strict` cookie (`AUTH_REFRESH_COOKIE` flag).
* **Client admin gating is cosmetic.** `useIsAdmin` is a UI hint only. Real
  enforcement is the backend's. `lib/security/authz.ts` adds
  `verifyAdminBackendAccess()` which hides admin UI when `GET /admin/users`
  returns 403, and documents the `requireServerAuth` server-component guard
  pattern for future server-rendered protected routes.
* **Sanitization:** user HTML is rendered through `rehype-sanitize`
  (`components/bayan/markdown-renderer.tsx`); `javascript:`/`data:` hrefs are
  stripped.

## Backend contracts (T4)

`lib/api/contracts.ts` enumerates every feature whose behaviour depends on a
pending backend contract (`HIGHLIGHTS`, `READING_PROGRESS_SYNC`,
`AUTH_REFRESH_COOKIE`, `PRIVACY_PREFERENCES`, `AI_BOOK_CONTEXT`, `TWO_FA_STATUS`,
`ADMIN_RESTORE_BACKUP`). `tests/api/*.contract.test.ts` assert the request shapes
the frontend emits; several are **blocked-on-backend** and stay behind flags until
the backend ships the agreed schema.

## Testing

* Unit/integration: Vitest (`tests/**`). API/contract tests mock the shared
  client so they run without a live backend.
* CI (`frontend.yml`) runs eslint, `tsc --noEmit`, and `vitest --coverage`; a
  coverage gate fails the build on regression.
* e2e lives under `tests/e2e` (Playwright).
