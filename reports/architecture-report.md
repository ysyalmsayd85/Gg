# Architecture Report

> Generated: 2026-11-28T19:40:33+00:00 by the Discovery Agent (static source analysis).

## Stack

| Layer | Detail |
|---|---|
| Frontend | Next.js 16.3.3 / React ^19 |
| Frontend package manager | pnpm |
| Frontend tests | vitest, @playwright/test, @lhci/cli |
| Backend | FastAPI |
| Backend package manager | uv |
| Data stores | PostgreSQL (asyncpg), SQLAlchemy (async ORM), Redis, Alembic migrations |

## Frontend routes

| Route | Source | Dynamic |
|---|---|---|
| `/admin` | `app/admin/page.tsx` | no |
| `/auth` | `app/auth/page.tsx` | no |
| `/author/:name` | `app/author/[name]/page.tsx` | yes |
| `/bayan` | `app/bayan/page.tsx` | no |
| `/billing` | `app/billing/page.tsx` | no |
| `/book/:id` | `app/book/[id]/page.tsx` | yes |
| `/design-system` | `app/design-system/page.tsx` | no |
| `/discover` | `app/discover/page.tsx` | no |
| `/explore` | `app/explore/page.tsx` | no |
| `/library` | `app/library/page.tsx` | no |
| `/library/submissions` | `app/library/submissions/page.tsx` | no |
| `/` | `app/page.tsx` | no |
| `/profile` | `app/profile/page.tsx` | no |
| `/publish` | `app/publish/page.tsx` | no |
| `/reader` | `app/reader/page.tsx` | no |
| `/recommendations` | `app/recommendations/page.tsx` | no |
| `/requests` | `app/requests/page.tsx` | no |
| `/reviews` | `app/reviews/page.tsx` | no |
| `/vocabulary` | `app/vocabulary/page.tsx` | no |

## Backend API

OpenAPI spec: `/workspaces/Gg/Bayan-backend-main/docs/handoff/openapi.json` — available

Discovered 194 operations across 166 paths.

### API tags

- `admin` — 10 operations
- `admin-books` — 8 operations
- `admin-compliance` — 4 operations
- `admin-system` — 91 operations
- `api-keys` — 3 operations
- `auth` — 15 operations
- `authors` — 2 operations
- `billing` — 6 operations
- `books` — 5 operations
- `categories` — 1 operations
- `chat` — 15 operations
- `compliance` — 3 operations
- `discover` — 1 operations
- `gamification` — 3 operations
- `library` — 11 operations
- `notifications` — 6 operations
- `offline` — 4 operations
- `reader` — 12 operations
- `recommendations` — 1 operations
- `requests` — 4 operations
- `reviews` — 5 operations
- `roles` — 4 operations
- `self-publishing` — 3 operations
- `sessions` — 3 operations
- `system` — 5 operations
- `translation` — 1 operations
- `users` — 16 operations
- `vocabulary` — 9 operations

## Classification

- **Discovered**: routes and endpoints read from source / OpenAPI (static).
- **Tested**: see `reports/ui-test-report.json` and `reports/api-test-report.json`.
- **Inaccessible**: anything the runtime agents could not reach (recorded per-run).
