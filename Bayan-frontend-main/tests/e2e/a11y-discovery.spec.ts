/**
 * Phase 3 — Discovery Surfaces accessibility gate (G6).
 *
 * Axe scan of every Phase 3 route/state, per the master plan's G6 row
 * ("Axe a11y clean on every route/state in scope ... + per-surface axe scan").
 *
 * Each test signs in with a *fresh* session: the backend rotates the refresh
 * token on every use and revokes the session when an older-generation token is
 * replayed, so a single captured token pair can only drive one page load.
 */
import { test, expect, type Page, type APIRequestContext } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import {
  loginUser,
  injectAuthState,
  getFirstBookId,
  gotoAuthenticated,
  waitForAnimationsToSettle,
  summarizeAxeViolations,
} from './helpers'

const EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'
const API = 'http://localhost:8000/api/v1'

/** WCAG tags the project gates on. */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async function signIn(page: Page, request: APIRequestContext) {
  const tokens = await loginUser(request, { email: EMAIL, password: PASSWORD })
  await injectAuthState(page, tokens, { email: EMAIL })
  return tokens
}

/** Run axe and assert a clean result, printing every violation when it is not. */
async function expectAxeClean(page: Page, label: string) {
  // Surfaces here stagger their entrance, so scan only once the page has settled
  // — see waitForAnimationsToSettle for why an unsettled scan is meaningless.
  await waitForAnimationsToSettle(page)
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  if (results.violations.length > 0) {
    throw new Error(`axe violations on ${label}:\n  ${summarizeAxeViolations(results.violations)}`)
  }
  expect(results.violations).toEqual([])
}

test.describe('Phase 3 discovery surfaces — axe', () => {
  test('home page passes axe', async ({ page, request }) => {
    await signIn(page, request)
    await gotoAuthenticated(page, '/')
    await expectAxeClean(page, '/')
  })

  test('explore landing passes axe', async ({ page, request }) => {
    await signIn(page, request)
    await gotoAuthenticated(page, '/explore')
    await expectAxeClean(page, '/explore')
  })

  test('explore search results pass axe', async ({ page, request }) => {
    await signIn(page, request)
    await gotoAuthenticated(page, '/explore?q=Deep')
    await expectAxeClean(page, '/explore?q=Deep')
  })

  test('explore empty-results state passes axe', async ({ page, request }) => {
    await signIn(page, request)
    await gotoAuthenticated(page, '/explore?q=zzznonexistentquery999')
    await expectAxeClean(page, '/explore?q=<no matches>')
  })

  test('explore category mode passes axe', async ({ page, request }) => {
    await signIn(page, request)
    await gotoAuthenticated(page, '/explore?category=11')
    await expectAxeClean(page, '/explore?category=11')
  })

  test('advanced filter drawer passes axe when open', async ({ page, request }) => {
    await signIn(page, request)
    await gotoAuthenticated(page, '/explore')
    await page.locator('button[aria-label="فلاتر متقدمة"]').click()
    await expect(page.locator('[role="dialog"]')).toBeVisible()
    await expectAxeClean(page, '/explore + filter drawer')
  })

  test('book preview sheet passes axe when open', async ({ page, request }) => {
    await signIn(page, request)
    await gotoAuthenticated(page, '/explore')
    await page.locator('button[aria-label^="فتح كتاب"]').first().click()
    await expect(page.locator('[role="dialog"]')).toBeVisible()
    await expectAxeClean(page, '/explore + preview sheet')
  })

  test('discover feed passes axe', async ({ page, request }) => {
    await signIn(page, request)
    await gotoAuthenticated(page, '/discover')
    await expectAxeClean(page, '/discover')
  })

  test('book detail passes axe', async ({ page, request }) => {
    const tokens = await loginUser(request, { email: EMAIL, password: PASSWORD })
    const bookId = await getFirstBookId(request, tokens.access_token)
    await injectAuthState(page, tokens, { email: EMAIL })
    await gotoAuthenticated(page, `/book/${bookId}`)
    await expectAxeClean(page, `/book/${bookId}`)
  })

  test('author screen passes axe', async ({ page, request }) => {
    // Take a real author name from the discover feed so the scan covers a
    // populated screen rather than the empty state. /discover is tenant- and
    // session-scoped — called anonymously it answers every list empty, so this
    // must carry the bearer token (the page then has to be signed in too).
    const tokens = await signIn(page, request)
    const res = await request.get(`${API}/discover`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })
    expect(res.ok()).toBe(true)
    const data = await res.json()
    const name: string | undefined = (data.authors ?? []).find(
      (a: { name?: string }) => a.name && a.name !== 'Unknown',
    )?.name
    expect(name, 'discover feed must expose at least one named author').toBeTruthy()

    await gotoAuthenticated(page, `/author/${encodeURIComponent(name!)}`)
    await expectAxeClean(page, `/author/${name}`)
  })

  test('author search interaction stays axe-clean', async ({ page, request }) => {
    const tokens = await signIn(page, request)
    const res = await request.get(`${API}/discover`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })
    const data = await res.json()
    const name: string = (data.authors ?? []).find(
      (a: { name?: string }) => a.name && a.name !== 'Unknown',
    )!.name

    await gotoAuthenticated(page, `/author/${encodeURIComponent(name)}`)

    // Type into the 24-card search box and re-scan the filtered state.
    const box = page.locator('input[type="text"], input[type="search"]').first()
    if (await box.count()) {
      await box.fill(name.split(' ')[0])
      await page.waitForTimeout(600)
    }
    await expectAxeClean(page, `/author/${name} (searched)`)
  })
})
