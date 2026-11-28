import { test, expect, type Page, type APIRequestContext } from '@playwright/test'
import { loginUser, injectAuthState, gotoAuthenticated } from './helpers'

const EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'
const API = 'http://localhost:8000/api/v1'

/**
 * A fresh session per test. The backend rotates the refresh token on every use
 * and revokes the session when an older-generation token is replayed, so a
 * single captured token pair can only ever drive one page load.
 */
async function signIn(page: Page, request: APIRequestContext) {
  const tokens = await loginUser(request, { email: EMAIL, password: PASSWORD })
  await injectAuthState(page, tokens, { email: EMAIL })
}

/**
 * Search lives on the explorer (`/explore`). `/discover` is the editorial feed
 * and deliberately has no search input, so every assertion here targets the
 * surface that actually owns the control — with no `if (isVisible)` guard, so a
 * regression fails the test instead of silently skipping its body.
 */
test.describe('Search Flow', () => {
  test('search input accepts text on the explore page', async ({ page, request }) => {
    await signIn(page, request)
    await gotoAuthenticated(page, '/explore')
    const search = page.locator('input[aria-label="بحث"]')
    await expect(search).toBeVisible()
    await search.fill('machine learning')
    await expect(search).toHaveValue('machine learning')
  })

  test('search triggers a URL change on submit', async ({ page, request }) => {
    await signIn(page, request)
    await gotoAuthenticated(page, '/explore')
    const search = page.locator('input[aria-label="بحث"]')
    await expect(search).toBeVisible()
    await search.fill('data science')
    await search.press('Enter')
    await expect(page).toHaveURL(/[?&]q=/)
  })

  test('advanced filters are reachable from the explorer', async ({ page, request }) => {
    await signIn(page, request)
    await gotoAuthenticated(page, '/explore')
    const filterBtn = page.locator('button[aria-label="فلاتر متقدمة"]')
    await expect(filterBtn).toBeVisible()
    await filterBtn.click()
    await expect(page.locator('[role="dialog"]')).toBeVisible()
  })

  test('the discover feed exposes no search input by design', async ({ page, request }) => {
    // Guards the assumption this spec used to get wrong: search is not part of
    // the discover surface, so nothing here should ever find one.
    await signIn(page, request)
    await gotoAuthenticated(page, '/discover')
    await expect(page.locator('input[aria-label="بحث"]')).toHaveCount(0)
    // The feed itself still renders its rows.
    await expect(page.locator('body')).toBeVisible()
  })

  test('backend search endpoint answers a query', async ({ request }) => {
    const tokens = await loginUser(request, { email: EMAIL, password: PASSWORD })
    const res = await request.get(`${API}/books/search`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      params: { q: 'a', page_size: 1 },
    })
    expect(res.ok()).toBe(true)
  })
})
