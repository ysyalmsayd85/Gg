/**
 * Phase 3 G5 — book search & browse coverage.
 *
 * These assertions used to be conditional no-ops: each one checked whether a
 * search input existed and, when it did not, fell through to `expect(body).
 * toBeVisible()` (or asserted nothing at all). They passed while measuring
 * nothing. They are now unconditional and assert what each surface actually
 * renders.
 *
 * Route facts this file encodes (verified against the running app):
 *   - `/explore` and `/` are auth-gated by middleware.ts; `/discover` is public.
 *   - Search/filter controls live on `/explore` only. `/discover` renders zero
 *     `<input>` elements by design, so "no search on /discover" is asserted
 *     explicitly rather than skipped.
 */
import { test, expect } from '@playwright/test'
import { loginUser, injectAuthState, gotoAuthenticated } from './helpers'

const EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

test.describe('Discovery auth gating', () => {
  test('explore page redirects to auth when not authenticated', async ({ page }) => {
    await page.goto('/explore')
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
  })

  test('home page redirects to auth when not authenticated', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
  })

  test('library page redirects to auth when not authenticated', async ({ page }) => {
    await page.goto('/library')
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
  })
})

test.describe('Discover feed', () => {
  test('discover is public and renders its section rows', async ({ page }) => {
    await page.goto('/discover')
    await expect(page).toHaveURL(/\/discover$/)
    // Authenticated so the personalized row has data to render.
    const tokens = await loginUser(page.request, { email: EMAIL, password: PASSWORD })
    await injectAuthState(page, tokens, { email: EMAIL })
    await gotoAuthenticated(page, '/discover')

    await expect(page.getByRole('heading', { name: 'اكتشف', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'الكتب الشائعة' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'التصنيفات' })).toBeVisible()
  })

  test('discover exposes no search input by design', async ({ page }) => {
    await page.goto('/discover')
    // Zero inputs is the documented design: search belongs to /explore.
    await expect(page.locator('input')).toHaveCount(0)
  })

  test('discover book cards open a book', async ({ page, request }) => {
    const tokens = await loginUser(request, { email: EMAIL, password: PASSWORD })
    await injectAuthState(page, tokens, { email: EMAIL })
    await gotoAuthenticated(page, '/discover')

    const openBook = page.locator('button[aria-label^="فتح كتاب"]').first()
    await expect(openBook).toBeVisible()
    await openBook.click()
    await expect(page).toHaveURL(/\/(book|author)\//)
  })

  test('discover category chips and see-all controls are present', async ({ page, request }) => {
    // GET /discover is session-scoped: anonymously the genre rows come back
    // empty, so the chips (which carry their book count) never render. Sign in
    // the way the sibling "discover book cards open a book" test does.
    const tokens = await loginUser(request, { email: EMAIL, password: PASSWORD })
    await injectAuthState(page, tokens, { email: EMAIL })
    await gotoAuthenticated(page, '/discover')
    await expect(page.getByRole('button', { name: 'عرض الكل' }).first()).toBeVisible()
    // Genre chips carry their book count in the accessible name. The count is
    // rendered BEFORE the noun ("أدب عربي3 كتاب"), so anchoring on /كتاب$/
    // can never match — pin to the count + noun instead.
    await expect(page.getByRole('button', { name: /\d+\s*كتاب/ }).first()).toBeVisible()
  })
})

test.describe('Auth entry point', () => {
  test('auth page switches from social sign-in to the email form', async ({ page }) => {
    await page.goto('/auth')
    await page.getByRole('button', { name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i }).click()
    await expect(page.getByPlaceholder('name@example.com')).toBeVisible()
  })
})
