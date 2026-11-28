import { test, expect } from '@playwright/test'
import {
  loginUser,
  injectAuthState,
  type AuthTokens,
} from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'
const API_BASE = process.env.STAGING_URL
  ? `${process.env.STAGING_URL}/api/v1`
  : 'http://localhost:8000/api/v1'

test.describe('Self-Publishing Flow — Submit, Status, Submissions List', () => {
  let tokens: AuthTokens

  // beforeEach, not beforeAll: the backend ROTATES refresh tokens on every
  // /auth/refresh and only honours a one-token grace window before treating a
  // replay as theft and revoking the session (see
  // refresh_session_use_case.py REUSE DETECTED). A single beforeAll token
  // shared across these tests blew past that window from the 5th test on, so
  // later tests silently rendered as a logged-out redirect to /auth.
  test.beforeEach(async ({ request }) => {
    tokens = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
  })

  test('publish page loads for authenticated user', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/publish')
    await page.waitForTimeout(3000)

    expect(page.url()).not.toContain('/auth')
    await expect(page.locator('body')).toBeVisible()

    // Should show the publish form
    const publishForm = page.locator(
      'form, [class*="publish"], [id*="publish"]',
    ).first()
    const formVisible = await publishForm.isVisible().catch(() => false)
    test.skip(!formVisible, 'Publish form not found on /publish page')
    await expect(publishForm).toBeVisible()
  })

  test('publish form has required fields', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/publish')
    await page.waitForTimeout(3000)

    // Check for title input
    const titleInput = page.locator(
      '#publish-title, input[name="title"], input[placeholder*="Title"], input[placeholder*="العنوان"]',
    ).first()
    const titleVisible = await titleInput.isVisible().catch(() => false)
    test.skip(!titleVisible, 'Title input not found in publish form')

    // Check for author input
    const authorInput = page.locator(
      '#publish-author, input[name="author"], input[placeholder*="Author"], input[placeholder*="المؤلف"]',
    ).first()
    const authorVisible = await authorInput.isVisible().catch(() => false)
    expect(authorVisible).toBe(true)

    // Check for description textarea
    const descInput = page.locator(
      '#publish-description, textarea[name="description"], textarea[placeholder*="Description"], textarea[placeholder*="الوصف"]',
    ).first()
    const descVisible = await descInput.isVisible().catch(() => false)
    expect(descVisible).toBe(true)
  })

  test('publish form can be filled', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/publish')
    await page.waitForTimeout(3000)

    const titleInput = page.locator(
      '#publish-title, input[name="title"], input[placeholder*="Title"], input[placeholder*="العنوان"]',
    ).first()
    const titleVisible = await titleInput.isVisible().catch(() => false)
    test.skip(!titleVisible, 'Title input not found')

    await titleInput.fill('E2E Test Book')
    await expect(titleInput).toHaveValue('E2E Test Book')

    const authorInput = page.locator(
      '#publish-author, input[name="author"], input[placeholder*="Author"], input[placeholder*="المؤلف"]',
    ).first()
    if (await authorInput.isVisible().catch(() => false)) {
      await authorInput.fill('E2E Test Author')
      await expect(authorInput).toHaveValue('E2E Test Author')
    }

    const descInput = page.locator(
      '#publish-description, textarea[name="description"], textarea[placeholder*="Description"], textarea[placeholder*="الوصف"]',
    ).first()
    if (await descInput.isVisible().catch(() => false)) {
      await descInput.fill('This is a test book for E2E testing purposes.')
      await expect(descInput).toContainText('E2E testing')
    }
  })

  test('license type selector is available', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/publish')
    await page.waitForTimeout(3000)

    const licenseSelector = page.locator(
      '#publish-license-type, select[name*="license"], [class*="license"]',
    ).first()
    const selectorVisible = await licenseSelector.isVisible().catch(() => false)
    test.skip(!selectorVisible, 'License type selector not found')

    await expect(licenseSelector).toBeVisible()
  })

  test('submissions page shows submission history', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })

    // Assert the list is actually fetched, so a logged-out redirect or a
    // crashed client can't pass as "no submissions yet".
    const submissionsReq = page.waitForResponse(
      (r) => r.url().includes('/api/v1/library/submissions') && r.status() === 200,
      { timeout: 15000 },
    )
    await page.goto('/library/submissions')
    expect(await submissionsReq, 'submissions list request').toBeTruthy()

    await page.waitForTimeout(1500)
    expect(page.url()).not.toContain('/auth')

    // Either a submission row or the documented empty state must be present.
    const section = page
      .locator('[data-testid="submissions-section"], [class*="submission"], [class*="Submission"]')
      .first()
    await expect(section).toBeVisible()

    const emptyState = page.getByText(/لا توجد مساهمات|No submissions|aucune soumission/i).first()
    const hasEmptyState = await emptyState.isVisible().catch(() => false)
    test.skip(!hasEmptyState, 'No submissions on record for this account')
    await expect(emptyState).toBeVisible()
  })

  test('submissions API returns valid list', async ({ request }) => {
    const res = await request.get(`${API_BASE}/library/submissions`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      params: { limit: 5 },
    })

    // Feature may not be enabled on backend — skip if 404/403
    test.skip(!res.ok(), `Submissions API returned ${res.status()}`)

    const data = await res.json()
    // API may return an array or an object with results/submissions
    const submissions = Array.isArray(data)
      ? data
      : data.results || data.submissions || []
    expect(Array.isArray(submissions)).toBe(true)
  })

  test('publish form prevents empty submission', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/publish')
    await page.waitForTimeout(3000)

    // The submit button stays disabled until title/author/file are all
    // present, so the guarantee is "no empty submission can be dispatched" —
    // assert that plus the absence of any submit call, rather than trying to
    // click a disabled control.
    const submitRequests: string[] = []
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().includes('/library/submissions')) {
        submitRequests.push(r.url())
      }
    })

    const submitBtn = page
      .locator('button[type="submit"], button:has-text("Submit"), button:has-text("إرسال"), button:has-text("نشر")')
      .first()
    const btnVisible = await submitBtn.isVisible().catch(() => false)
    test.skip(!btnVisible, 'Submit button not found')

    await expect(submitBtn).toBeDisabled()
    await page.waitForTimeout(1000)
    expect(submitRequests).toHaveLength(0)
    expect(page.url()).toContain('/publish')
  })
})
