import { test, expect } from '@playwright/test'
import { loginUser, injectAuthState, type AuthTokens } from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

test.describe('Notifications', () => {
  let tokens: AuthTokens

  test.beforeAll(async ({ request }) => {
    tokens = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
  })

  test('notifications screen opens from the profile bell for an authenticated user', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/profile')

    // Open the internal notifications screen via the bell button
    await expect(
      page.getByRole('button', { name: /Notifications|الإشعارات/i }),
    ).toBeVisible({ timeout: 15_000 })
    await page.getByRole('button', { name: /Notifications|الإشعارات/i }).click()

    // Notifications screen header + preferences gear render (i18n-ready)
    await expect(
      page.getByRole('heading', { name: /Notifications|الإشعارات/i, level: 1 }),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      page.getByRole('button', { name: /Notification Preferences|تفضيلات الإشعارات/i }),
    ).toBeVisible({ timeout: 10_000 })
  })
})
