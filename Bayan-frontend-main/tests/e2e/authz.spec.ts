import { test, expect } from '@playwright/test'
import { loginUser, injectAuthState, type AuthTokens } from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

test.describe('Route authorization (browser-level)', () => {
  test.describe('unauthenticated users are redirected to /auth', () => {
    for (const route of ['/admin', '/library', '/profile']) {
      test(`${route} redirects to auth`, async ({ page }) => {
        await page.goto(route)
        await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
      })
    }
  })

  test.describe('authenticated non-admin users', () => {
    let tokens: AuthTokens

    test.beforeAll(async ({ request }) => {
      // A freshly registered/auto-logged-in user has no admin role by default.
      tokens = await loginUser(request, {
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
      })
    })

    test('/admin shows the denied screen and hides admin content', async ({ page }) => {
      await injectAuthState(page, tokens, { email: TEST_EMAIL })
      await page.goto('/admin')

      // Denied screen (client-side non-admin gate) — not redirected to /auth.
      await expect(
        page.getByRole('heading', { name: /Unauthorized|غير مصرح/i }),
      ).toBeVisible({ timeout: 15_000 })

      // Admin tabs must NOT be present for a non-admin.
      await expect(
        page.getByRole('button', { name: /Overview|نظرة عامة/i }).first(),
      ).toHaveCount(0)
    })

    test('admin navigation entry is hidden for a non-admin', async ({ page }) => {
      await injectAuthState(page, tokens, { email: TEST_EMAIL })
      await page.goto('/')

      // The Admin link only renders when useIsAdmin() is true.
      await expect(
        page.getByRole('link', { name: /Admin|الإدارة/i }),
      ).toHaveCount(0)
    })
  })
})
