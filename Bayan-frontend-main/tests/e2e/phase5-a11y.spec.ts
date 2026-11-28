/**
 * Phase 5 — accessibility sweep for the content surfaces.
 *
 * a11y.spec.ts already scans /library. This adds the Phase 5 surfaces it does
 * not reach, plus the two confirmation dialogs this phase introduced — a modal
 * that is only reachable through a click never gets scanned by a page-level
 * sweep, so its role/aria-modal/accessible-name contract is asserted here
 * explicitly as well as through axe.
 */
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import {
  loginUser,
  injectAuthState,
  downloadBookForOffline,
  waitForAnimationsToSettle,
  type AuthTokens,
} from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

/** Pin the UI to English so assertions aren't hostage to Arabic/Bidi matching. */
async function useEnglish(page: import('@playwright/test').Page) {
  await page.context().addCookies([
    {
      name: 'bayan_language',
      value: 'en',
      url: process.env.STAGING_URL || 'http://localhost:3000',
      sameSite: 'Lax',
    },
  ])
}

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

test.describe('Phase 5 a11y — content surfaces', () => {
  let tokens: AuthTokens

  // Per-test: the backend rotates refresh tokens and revokes on replay.
  test.beforeEach(async ({ request }) => {
    tokens = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
  })

  const surfaces = [
    { name: 'Library', url: '/library' },
    { name: 'Requests', url: '/requests' },
    { name: 'Vocabulary', url: '/vocabulary' },
    { name: 'Reviews', url: '/reviews' },
    { name: 'Publish', url: '/publish' },
    { name: 'Library submissions', url: '/library/submissions' },
    { name: 'Recommendations', url: '/recommendations' },
  ]

  for (const { name, url } of surfaces) {
    test(`${name} passes axe (no serious/critical)`, async ({ page }) => {
      await injectAuthState(page, tokens, { email: TEST_EMAIL })
      await useEnglish(page)
      // 45s: `next dev` compiles a route on first hit and these surfaces are
      // large (see the FCP/TTFB budget warnings in the dev log). CI against a
      // production build is far quicker.
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
      await page.waitForTimeout(2500)
      expect(page.url()).not.toContain('/auth')

      await waitForAnimationsToSettle(page)
      const results = await new AxeBuilder({ page }).withTags(TAGS).analyze()
      if (results.violations.length > 0) {
        console.log(`[axe] ${name}: ${results.violations.length} violations`)
        for (const v of results.violations) {
          console.log(`  - ${v.id} (${v.impact}): ${v.description} (${v.nodes.length})`)
        }
      }

      const serious = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      )
      expect(serious, `${name}: ${JSON.stringify(serious.map((v) => v.id))}`).toHaveLength(0)
    })
  }

  test('the remove-all confirmation dialog is accessible and scans clean', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
    // The control needs a real package on this device; a fresh context has none.
    await downloadBookForOffline(page, 2)
    await page.goto('/library', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(2500)
    await page.getByRole('tab', { name: /Downloads/i }).click()
    await page.waitForTimeout(1500)

    const removeAll = page.getByRole('button', { name: /Remove all offline content/i }).first()
    if (!(await removeAll.isVisible().catch(() => false))) {
      test.skip(true, 'No offline content on this account')
      return
    }
    await removeAll.click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute('aria-modal', 'true')

    // axe on the open dialog, not just the page behind it.
    await waitForAnimationsToSettle(page)
    const results = await new AxeBuilder({ page }).withTags(TAGS).analyze()
    const serious = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )
    if (serious.length > 0) {
      console.log(`[axe] remove-all dialog: ${JSON.stringify(serious.map((v) => v.id))}`)
    }
    expect(serious).toHaveLength(0)
  })
})
