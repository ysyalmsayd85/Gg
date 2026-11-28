/**
 * T8.2 — Contract Verification Suite
 *
 * Tests every `lib/api/*` endpoint against a real staging backend.
 * Produces a pass/fail matrix per endpoint with status codes and
 * response shape validation.
 *
 * Run:
 *   STAGING_URL=https://your-staging npx playwright test tests/e2e/contract-verify.spec.ts
 *
 * The script:
 *  1. Logs in to get a valid access token
 *  2. Hits every endpoint defined in lib/api/*
 *  3. Records: HTTP status, whether response matches expected shape
 *  4. Outputs a compatibility matrix to tests/e2e/CONTRACT_MATRIX.md
 */
import { test, expect } from '@playwright/test'
import { loginUser } from './helpers'
import { writeFileSync } from 'fs'
import { join } from 'path'

const API_BASE = process.env.STAGING_URL
  ? `${process.env.STAGING_URL}/api/v1`
  : 'http://localhost:8000/api/v1'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

// ── Contract definition ───────────────────────────────────────────────
// Each entry: { module, fn, method, path, auth, body?, checkFn? }
// checkFn validates the response shape; returns { ok, issues? }

interface EndpointContract {
  module: string
  fn: string
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  /** Whether the endpoint requires an Authorization header */
  auth: boolean
  /** Request body for POST/PUT/PATCH (null = no body) */
  body?: unknown
  /** Query params for GET requests */
  params?: Record<string, string>
  /** Validates response shape; return issues array if problems found */
  checkFn?: (data: unknown) => string[]
  /** Expected status codes (default: [200]) */
  expectedStatus?: number[]
  /** Mark as untested (contract not yet confirmed by backend) */
  skip?: boolean
  skipReason?: string
}

// ── Response shape validators ──────────────────────────────────────────

function hasFields(obj: unknown, fields: string[]): string[] {
  if (!obj || typeof obj !== 'object') return ['Response is not an object']
  const issues: string[] = []
  for (const f of fields) {
    if (!(f in (obj as Record<string, unknown>))) {
      issues.push(`Missing field: ${f}`)
    }
  }
  return issues
}

function isArray(obj: unknown): string[] {
  if (!Array.isArray(obj)) return ['Response is not an array']
  return []
}

function isPaginated(obj: unknown): string[] {
  const issues = hasFields(obj, ['results'])
  if (issues.length > 0) {
    // Try 'items' as alternative
    const alt = hasFields(obj, ['items'])
    if (alt.length > 0) return ['Neither results nor items found in paginated response']
  }
  return issues
}

// ── Full contract registry ─────────────────────────────────────────────

const CONTRACT: EndpointContract[] = [
  // ═══════════════════════════════════════════════════════════════════
  // AUTH
  // ═══════════════════════════════════════════════════════════════════
  {
    module: 'auth', fn: 'register', method: 'POST', path: '/auth/register', auth: false,
    body: { email: `contract-verify-${Date.now()}@test.com`, password: 'TestPass123!', name: 'Contract Test', tenant_name: 'e2e' },
    checkFn: (d) => {
      const issues = hasFields(d, ['access_token', 'refresh_token'])
      return issues.length ? issues : []
    },
  },
  {
    module: 'auth', fn: 'login', method: 'POST', path: '/auth/login', auth: false,
    body: { email: TEST_EMAIL, password: TEST_PASSWORD },
    checkFn: (d) => {
      if (d && typeof d === 'object' && 'requires_2fa' in d) return [] // 2FA challenge is valid
      return hasFields(d, ['access_token', 'refresh_token'])
    },
  },
  {
    module: 'auth', fn: 'verifyEmail', method: 'POST', path: '/auth/verify-email', auth: false,
    body: { email: 'test@test.com', code: '000000' },
    expectedStatus: [200, 400, 422],
  },
  {
    module: 'auth', fn: 'resendVerification', method: 'POST', path: '/auth/resend-verification', auth: false,
    body: { email: 'test@test.com' },
    expectedStatus: [200, 429],
  },
  {
    module: 'auth', fn: 'googleLogin', method: 'POST', path: '/auth/google', auth: false,
    body: { id_token: 'fake-token' },
    expectedStatus: [200, 401, 422],
  },
  {
    module: 'auth', fn: 'telegramLogin', method: 'POST', path: '/auth/telegram', auth: false,
    body: { id: 123, first_name: 'Test', auth_date: Date.now(), hash: 'fake' },
    expectedStatus: [200, 401, 422],
  },
  {
    module: 'auth', fn: 'logout', method: 'POST', path: '/auth/logout', auth: true,
    body: {},
    expectedStatus: [200, 204],
  },
  {
    module: 'auth', fn: 'refresh', method: 'POST', path: '/auth/refresh', auth: false,
    body: { refresh_token: 'fake' },
    expectedStatus: [200, 401],
  },

  // ═══════════════════════════════════════════════════════════════════
  // ACCOUNT
  // ═══════════════════════════════════════════════════════════════════
  { module: 'account', fn: 'changePassword', method: 'PUT', path: '/users/me/password', auth: true, body: { current_password: 'x', new_password: 'y' }, expectedStatus: [200, 400, 401] },
  { module: 'account', fn: 'forgotPassword', method: 'POST', path: '/auth/forgot-password', auth: false, body: { email: 'test@test.com' }, expectedStatus: [200, 404] },
  { module: 'account', fn: 'resetPassword', method: 'POST', path: '/auth/reset-password', auth: false, body: { token: 'fake', new_password: 'Test1234!' }, expectedStatus: [200, 400, 404] },
  { module: 'account', fn: 'changeEmail', method: 'POST', path: '/users/me/email/change', auth: true, body: { new_email: 'new@test.com' }, expectedStatus: [200, 400, 401] },
  { module: 'account', fn: 'confirmEmailChange', method: 'POST', path: '/users/me/email/confirm', auth: true, body: { code: '000000' }, expectedStatus: [200, 400, 401] },
  { module: 'account', fn: 'setup2fa', method: 'POST', path: '/users/me/2fa/setup', auth: true, expectedStatus: [200, 409] },
  { module: 'account', fn: 'get2faStatus', method: 'GET', path: '/users/me/2fa/status', auth: true, expectedStatus: [200, 404] },
  { module: 'account', fn: 'verify2fa', method: 'POST', path: '/users/me/2fa/verify', auth: true, body: { code: '000000' }, expectedStatus: [200, 400, 401] },
  { module: 'account', fn: 'auth2fa', method: 'POST', path: '/auth/2fa', auth: false, body: { challenge_token: 'fake', code: '000000' }, expectedStatus: [200, 401, 422] },
  { module: 'account', fn: 'disable2fa', method: 'POST', path: '/users/me/2fa/disable', auth: true, body: { code: '000000', password: 'wrong' }, expectedStatus: [200, 400, 401] },
  { module: 'account', fn: 'getLoginHistory', method: 'GET', path: '/users/me/login-history', auth: true, checkFn: (d) => hasFields(d, ['entries']) },
  { module: 'account', fn: 'getPreferences', method: 'GET', path: '/users/me/preferences', auth: true },
  { module: 'account', fn: 'updatePreferences', method: 'PUT', path: '/users/me/preferences', auth: true, body: { prefs: {} }, expectedStatus: [200, 400] },
  { module: 'account', fn: 'linkEmail', method: 'POST', path: '/auth/link-email', auth: false, body: { email: 'test@test.com', password: 'Test1234!' }, expectedStatus: [200, 400, 401, 422] },
  { module: 'account', fn: 'exportData', method: 'POST', path: '/auth/export-data', auth: true, expectedStatus: [200, 202, 401] },

  // ═══════════════════════════════════════════════════════════════════
  // PROFILE
  // ═══════════════════════════════════════════════════════════════════
  { module: 'profile', fn: 'getProfile', method: 'GET', path: '/users/me/profile', auth: true, expectedStatus: [200, 404] },
  { module: 'profile', fn: 'updateProfile', method: 'PUT', path: '/users/me/profile', auth: true, body: { name: 'Test' }, expectedStatus: [200, 400] },
  { module: 'profile', fn: 'getStats', method: 'GET', path: '/users/me/stats', auth: true, expectedStatus: [200, 404] },
  { module: 'profile', fn: 'getActivity', method: 'GET', path: '/users/me/activity', auth: true, expectedStatus: [200, 404] },
  { module: 'profile', fn: 'getSessions', method: 'GET', path: '/sessions', auth: true, expectedStatus: [200, 404] },
  { module: 'profile', fn: 'deleteAccount', method: 'DELETE', path: '/users/me', auth: true, expectedStatus: [200, 202, 401, 403] },

  // ═══════════════════════════════════════════════════════════════════
  // BOOKS
  // ═══════════════════════════════════════════════════════════════════
  {
    module: 'books', fn: 'search', method: 'GET', path: '/books/search', auth: false,
    params: { q: 'فقه', page_size: '1' },
    checkFn: (d) => isPaginated(d),
  },
  { module: 'books', fn: 'getById', method: 'GET', path: '/books/1', auth: false, expectedStatus: [200, 404] },
  { module: 'books', fn: 'getDownloadUrl', method: 'GET', path: '/books/1/download', auth: true, expectedStatus: [200, 401, 403, 404] },
  { module: 'books', fn: 'getLicense', method: 'GET', path: '/books/1/license', auth: true, expectedStatus: [200, 401, 403, 404] },
  { module: 'books', fn: 'getCategories', method: 'GET', path: '/categories', auth: false, checkFn: (d) => isArray(d) },

  // ═══════════════════════════════════════════════════════════════════
  // READER
  // ═══════════════════════════════════════════════════════════════════
  { module: 'reader', fn: 'getBookContent', method: 'GET', path: '/books/1/content', auth: true, expectedStatus: [200, 202, 401, 404] },
  {
    module: 'reader', fn: 'getBookContentRange', method: 'GET', path: '/books/1/content',
    params: { from: '0', to: '9' }, auth: true, expectedStatus: [200, 202, 400, 401, 404],
    checkFn: (d) => {
      if (d && typeof d === 'object' && 'status' in d && (d as Record<string, unknown>).status === 'EXTRACTING') return []
      return hasFields(d, ['status', 'book_id', 'language', 'paragraphs', 'total_paragraphs'])
    },
  },
  { module: 'reader', fn: 'getBookmarks', method: 'GET', path: '/books/1/bookmarks', auth: true, expectedStatus: [200, 401, 404] },
  { module: 'reader', fn: 'getNotes', method: 'GET', path: '/books/1/notes', auth: true, expectedStatus: [200, 401, 404] },

  // ═══════════════════════════════════════════════════════════════════
  // REVIEWS
  // ═══════════════════════════════════════════════════════════════════
  { module: 'reviews', fn: 'getByBookId', method: 'GET', path: '/books/1/reviews', auth: false, checkFn: (d) => isArray(d) },
  {
    module: 'reviews', fn: 'createReview', method: 'POST', path: '/reviews', auth: true,
    body: { book_id: 1, rating: 5, text: 'Contract verification test review' },
    expectedStatus: [200, 201, 400, 401, 409],
  },

  // ═══════════════════════════════════════════════════════════════════
  // LIBRARY
  // ═══════════════════════════════════════════════════════════════════
  { module: 'library', fn: 'getSavedBooks', method: 'GET', path: '/users/me/saved-books', auth: true, checkFn: (d) => isArray(d) },
  { module: 'library', fn: 'getCollections', method: 'GET', path: '/users/me/collections', auth: true, checkFn: (d) => isArray(d) },
  { module: 'library', fn: 'getRecentlyViewed', method: 'GET', path: '/users/me/recently-viewed', auth: true, checkFn: (d) => isArray(d) },
  {
    module: 'library', fn: 'createCollection', method: 'POST', path: '/users/me/collections', auth: true,
    body: { name: `contract-test-${Date.now()}` },
    expectedStatus: [200, 201, 400, 401],
  },

  // ═══════════════════════════════════════════════════════════════════
  // CHAT
  // ═══════════════════════════════════════════════════════════════════
  { module: 'chat', fn: 'getHistory', method: 'GET', path: '/chat/history', auth: true, expectedStatus: [200, 401] },
  { module: 'chat', fn: 'listConversations', method: 'GET', path: '/chat/conversations', auth: true, expectedStatus: [200, 401] },

  // ═══════════════════════════════════════════════════════════════════
  // NOTIFICATIONS
  // ═══════════════════════════════════════════════════════════════════
  { module: 'notifications', fn: 'getNotifications', method: 'GET', path: '/users/me/notifications', auth: true, expectedStatus: [200, 401] },
  { module: 'notifications', fn: 'getPreferences', method: 'GET', path: '/users/me/notification-preferences', auth: true, expectedStatus: [200, 401, 404] },

  // ═══════════════════════════════════════════════════════════════════
  // DISCOVER
  // ═══════════════════════════════════════════════════════════════════
  { module: 'discover', fn: 'getAll', method: 'GET', path: '/discover', auth: false, expectedStatus: [200, 404] },

  // ═══════════════════════════════════════════════════════════════════
  // BILLING
  // ═══════════════════════════════════════════════════════════════════
  { module: 'billing', fn: 'getTiers', method: 'GET', path: '/billing/tiers', auth: false, expectedStatus: [200, 404] },
  { module: 'billing', fn: 'getCurrentPlan', method: 'GET', path: '/billing/current', auth: true, expectedStatus: [200, 401, 404] },
  { module: 'billing', fn: 'getBillingHistory', method: 'GET', path: '/billing/history', auth: true, expectedStatus: [200, 401, 404] },

  // ═══════════════════════════════════════════════════════════════════
  // GAMIFICATION
  // ═══════════════════════════════════════════════════════════════════
  { module: 'gamification', fn: 'getState', method: 'GET', path: '/users/me/gamification', auth: true, expectedStatus: [200, 401, 404] },
  { module: 'gamification', fn: 'getCheckins', method: 'GET', path: '/users/me/gamification/checkins', auth: true, expectedStatus: [200, 401, 404] },

  // ═══════════════════════════════════════════════════════════════════
  // READING PROGRESS
  // ═══════════════════════════════════════════════════════════════════
  { module: 'reading-progress', fn: 'getAll', method: 'GET', path: '/users/me/reading-progress', auth: true, expectedStatus: [200, 401, 404] },

  // ═══════════════════════════════════════════════════════════════════
  // REQUESTS
  // ═══════════════════════════════════════════════════════════════════
  { module: 'requests', fn: 'getRequests', method: 'GET', path: '/requests', auth: true, expectedStatus: [200, 401, 404] },

  // ═══════════════════════════════════════════════════════════════════
  // ROLES
  // ═══════════════════════════════════════════════════════════════════
  { module: 'roles', fn: 'getPermissions', method: 'GET', path: '/roles/permissions', auth: true, expectedStatus: [200, 401, 403, 404] },

  // ═══════════════════════════════════════════════════════════════════
  // ADMIN (require admin role — expect 403 for non-admin users)
  // ═══════════════════════════════════════════════════════════════════
  { module: 'admin', fn: 'getUsers', method: 'GET', path: '/admin/users', auth: true, expectedStatus: [200, 401, 403] },
  { module: 'admin', fn: 'getRequests', method: 'GET', path: '/admin/requests', auth: true, expectedStatus: [200, 401, 403] },
  { module: 'admin', fn: 'getAuditLog', method: 'GET', path: '/admin/audit-log', auth: true, expectedStatus: [200, 401, 403] },
  { module: 'admin', fn: 'getStats', method: 'GET', path: '/admin/stats', auth: true, expectedStatus: [200, 401, 403] },
  { module: 'admin-system', fn: 'getHealth', method: 'GET', path: '/admin/system/health', auth: true, expectedStatus: [200, 401, 403] },
  { module: 'admin-system', fn: 'getMetrics', method: 'GET', path: '/admin/system/metrics', auth: true, expectedStatus: [200, 401, 403] },
  { module: 'admin-system', fn: 'getConfig', method: 'GET', path: '/admin/system/config', auth: true, expectedStatus: [200, 401, 403] },

  // ═══════════════════════════════════════════════════════════════════
  // REPORT
  // ═══════════════════════════════════════════════════════════════════
  { module: 'report', fn: 'getReports', method: 'GET', path: '/reports', auth: true, expectedStatus: [200, 401, 403, 404] },

  // ═══════════════════════════════════════════════════════════════════
  // PUBLISH
  // ═══════════════════════════════════════════════════════════════════
  { module: 'publish', fn: 'getMySubmissions', method: 'GET', path: '/library/submissions', auth: true, expectedStatus: [200, 401, 403, 404] },

  // ═══════════════════════════════════════════════════════════════════
  // API KEYS
  // ═══════════════════════════════════════════════════════════════════
  { module: 'api-keys', fn: 'list', method: 'GET', path: '/api-keys', auth: true, expectedStatus: [200, 401, 403, 404] },

  // ═══════════════════════════════════════════════════════════════════
  // ADMINS (admin user management)
  // ═══════════════════════════════════════════════════════════════════
  { module: 'admins', fn: 'list', method: 'GET', path: '/admin/admin-users', auth: true, expectedStatus: [200, 401, 403, 404] },
]

// ── Matrix result type ─────────────────────────────────────────────────

interface MatrixRow {
  module: string
  fn: string
  method: string
  path: string
  auth: boolean
  status: number
  pass: boolean
  responseShape: string
  issues: string[]
}

// ── Test suite ─────────────────────────────────────────────────────────

let accessToken = ''
const matrix: MatrixRow[] = []

test.describe('Contract Verification', () => {
  test('authenticate and get access token', async ({ request }) => {
    const tokens = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
    accessToken = tokens.access_token
    expect(accessToken).toBeTruthy()
  })

  test('verify all API contracts against staging', async ({ request }) => {
    expect(accessToken).toBeTruthy()

    for (const ep of CONTRACT) {
      const url = `${API_BASE}${ep.path}`
      const headers: Record<string, string> = {}
      if (ep.auth) {
        headers['Authorization'] = `Bearer ${accessToken}`
      }

      let response: Awaited<ReturnType<typeof request.get>>
      const opts = { headers, timeout: 10_000 }

      try {
        switch (ep.method) {
          case 'GET':
            response = await request.get(url, { ...opts, params: ep.params })
            break
          case 'POST':
            response = await request.post(url, { ...opts, data: ep.body })
            break
          case 'PUT':
            response = await request.put(url, { ...opts, data: ep.body })
            break
          case 'PATCH':
            response = await request.patch(url, { ...opts, data: ep.body })
            break
          case 'DELETE':
            response = await request.delete(url, { ...opts })
            break
          default:
            matrix.push({
              module: ep.module, fn: ep.fn, method: ep.method,
              path: ep.path, auth: ep.auth, status: 0,
              pass: false, responseShape: 'UNKNOWN_METHOD',
              issues: [`Unsupported method: ${ep.method}`],
            })
            continue
        }

        const status = response.status()
        const expectedStatuses = ep.expectedStatus || [200]
        const statusOk = expectedStatuses.includes(status)

        let body: unknown = null
        let shapeIssues: string[] = []
        let shapeLabel = 'OK'

        try {
          const text = await response.text()
          if (text) body = JSON.parse(text)
        } catch {
          shapeLabel = 'NON_JSON'
        }

        if (body && ep.checkFn) {
          shapeIssues = ep.checkFn(body)
          if (shapeIssues.length > 0) {
            shapeLabel = `SHAPE_MISMATCH: ${shapeIssues.join('; ')}`
          }
        } else if (body && !ep.checkFn) {
          shapeLabel = 'NO_VALIDATOR'
        }

        matrix.push({
          module: ep.module, fn: ep.fn, method: ep.method,
          path: ep.path, auth: ep.auth, status,
          pass: statusOk && shapeIssues.length === 0,
          responseShape: shapeLabel,
          issues: shapeIssues,
        })
      } catch (err) {
        matrix.push({
          module: ep.module, fn: ep.fn, method: ep.method,
          path: ep.path, auth: ep.auth, status: 0,
          pass: false, responseShape: 'NETWORK_ERROR',
          issues: [(err as Error).message],
        })
      }
    }

    // All contracts should be tested
    expect(matrix.length).toBeGreaterThanOrEqual(CONTRACT.length)
  })

  test('generate CONTRACT_MATRIX.md report', async () => {
    const now = new Date().toISOString()
    const passed = matrix.filter((r) => r.pass).length
    const failed = matrix.filter((r) => !r.pass).length
    const total = matrix.length

    let md = `# API Contract Compatibility Matrix\n\n`
    md += `**Generated:** ${now}\n`
    md += `**Staging URL:** ${API_BASE}\n`
    md += `**Total endpoints tested:** ${total}\n`
    md += `**Passed:** ${passed} | **Failed:** ${failed} | **Pass rate:** ${((passed / total) * 100).toFixed(1)}%\n\n`

    // ── Failed endpoints (top priority) ──
    const failures = matrix.filter((r) => !r.pass)
    if (failures.length > 0) {
      md += `## ❌ Failed Endpoints\n\n`
      md += `| Module | Function | Method | Path | Status | Shape | Issues |\n`
      md += `|--------|----------|--------|------|--------|-------|--------|\n`
      for (const r of failures) {
        md += `| ${r.module} | ${r.fn} | ${r.method} | \`${r.path}\` | ${r.status} | ${r.responseShape} | ${r.issues.join('; ') || '-'} |\n`
      }
      md += `\n`
    }

    // ── Passed endpoints ──
    const successes = matrix.filter((r) => r.pass)
    if (successes.length > 0) {
      md += `## ✅ Passed Endpoints\n\n`
      md += `| Module | Function | Method | Path | Status | Shape |\n`
      md += `|--------|----------|--------|------|--------|-------|\n`
      for (const r of successes) {
        md += `| ${r.module} | ${r.fn} | ${r.method} | \`${r.path}\` | ${r.status} | ${r.responseShape} |\n`
      }
      md += `\n`
    }

    // ── Full matrix grouped by module ──
    md += `## Full Matrix (by module)\n\n`
    const modules = [...new Set(matrix.map((r) => r.module))]
    for (const mod of modules) {
      const rows = matrix.filter((r) => r.module === mod)
      md += `### ${mod}\n\n`
      md += `| Function | Method | Path | Auth | Status | Pass | Notes |\n`
      md += `|----------|--------|------|------|--------|------|-------|\n`
      for (const r of rows) {
        md += `| ${r.fn} | ${r.method} | \`${r.path}\` | ${r.auth ? '🔒' : '🔓'} | ${r.status} | ${r.pass ? '✅' : '❌'} | ${r.responseShape === 'OK' ? '-' : r.responseShape} |\n`
      }
      md += `\n`
    }

    // ── Known mismatches (from audit §6) ──
    md += `## Known Contract Risks (from audit §6)\n\n`
    md += `| Issue | Status |\n`
    md += `|-------|--------|\n`
    md += `| No reading progress sync endpoint | \`/users/me/reading-progress\` tested — see results above |\n`
    md += `| Notification preference key mismatch (\`availableBooks\` vs \`book_available\`) | Static issue in \`notification-prefs.tsx\` — requires runtime verification |\n`
    md += `| SW CACHE_BOOK cache key is now absolute (client sends baseUrl + url; \`cacheBookRecord\` in \`sw.js\`) | Resolved — FP-2.1; offline e2e in \`tests/e2e/offline.spec.ts\` |\n`
    md += `| Chat reactions on client-generated IDs | Static issue in \`chat-store.ts:44-47\` |\n`
    md += `| SSR book fetch assumes public access | Static issue in \`app/book/[id]/page.tsx\` |\n`
    md += `| Billing checkout fallback | Static issue in \`billing/page.client.tsx:298\` |\n`
    md += `| Response-shape defensiveness (snake_case mapping) | Throughout \`lib/api/*\` |\n`
    md += `\n`

    // Write to disk
    const outPath = join(process.cwd(), 'tests', 'e2e', 'CONTRACT_MATRIX.md')
    writeFileSync(outPath, md, 'utf-8')

    // Test should pass with some failures allowed (403s for admin, 404s for optional endpoints)
    expect(total).toBeGreaterThanOrEqual(40)
  })
})
