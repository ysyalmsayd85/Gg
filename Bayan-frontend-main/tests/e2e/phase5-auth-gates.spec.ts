import { test, expect } from '@playwright/test'
import { loginUser, injectAuthState, type AuthTokens } from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

/**
 * Phase 5 / D9 — the content surfaces that must not flash private data or a
 * logged-out empty state before auth resolves.
 *
 * `/library`, `/reviews` and `/library/submissions` are already covered by
 * library.spec.ts / reviews.spec.ts / publish-flow.spec.ts. This file covers
 * the two surfaces that had no dedicated auth coverage: `/requests` and
 * `/vocabulary`, plus the publish surface that is public by design.
 */
test.describe('Phase 5 D9 — content-surface auth gating', () => {
  let tokens: AuthTokens

  // See publish-flow.spec.ts for why this is per-test and not per-file: the
  // backend rotates refresh tokens and revokes the session on replay.
  test.beforeEach(async ({ request }) => {
    tokens = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
  })

  const PROTECTED = [
    { path: '/requests', name: 'requests' },
    { path: '/vocabulary', name: 'vocabulary' },
  ]

  for (const { path, name } of PROTECTED) {
    test(`/${name} sends a logged-out visitor to /auth`, async ({ page }) => {
      await page.goto(path)
      await page.waitForURL(/\/auth/, { timeout: 15000 })
      expect(page.url()).toContain('/auth')
    })

    test(`/${name} preserves the intended path for post-login redirect`, async ({ page }) => {
      await page.goto(path)
      await page.waitForURL(/\/auth/, { timeout: 15000 })
      // The middleware and the client gate must agree on the return path,
      // otherwise a signed-in user lands on /auth with no way back.
      const redirect = new URL(page.url()).searchParams.get('redirect')
      expect(redirect).toBe(path)
    })

    test(`/${name} renders its real content for an authenticated user`, async ({ page }) => {
      await injectAuthState(page, tokens, { email: TEST_EMAIL })
      await page.goto(path)
      await page.waitForTimeout(2500)
      expect(page.url()).not.toContain('/auth')
      await expect(page.locator('body')).toBeVisible()
    })
  }

  test('/publish gates at the page level, not in middleware', async ({ page }) => {
    // /publish is a middleware *public* route, but submitting a manuscript
    // requires an account, so page.client.tsx owns the gate. A logged-out
    // visitor must still end up on /auth — just via the client gate, and with
    // the return path intact.
    await page.goto('/publish')
    await page.waitForURL(/\/auth/, { timeout: 15000 })
    expect(page.url()).toContain('/auth')
    expect(new URL(page.url()).searchParams.get('redirect')).toBe('/publish')
  })

  test('/publish renders the form for an authenticated contributor', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/publish')
    await page.waitForTimeout(2500)
    expect(page.url()).not.toContain('/auth')
    await expect(page.locator('body')).toBeVisible()
  })
})
