import { test, expect } from '@playwright/test'
import { loginUser, injectAuthState, type AuthTokens } from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

test.describe('Vocabulary', () => {
  let tokens: AuthTokens

  test.beforeAll(async ({ request }) => {
    tokens = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
  })

  test('vocabulary page renders its shell for an authenticated user', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/vocabulary')

    // Header — resolves only once i18n is ready (no raw key flash)
    await expect(
      page.getByRole('heading', { name: /Vocabulary|المفردات/i, level: 1 }),
    ).toBeVisible({ timeout: 15_000 })

    // Search field and status tabs are part of the always-present shell
    await expect(
      page.getByPlaceholder(/Search words|بحث/i),
    ).toBeVisible({ timeout: 10_000 })
    // The status-tab filter, not any button that merely contains the letters:
    // /الكل/ also appears inside every word row's aria-label ("تفاصيل الكلمة"),
    // so an unscoped getByRole matches 6 nodes and trips strict mode.
    await expect(
      page.getByRole('button', { name: /^الكل$|^All$/ }),
    ).toBeVisible({ timeout: 10_000 })
  })
})
