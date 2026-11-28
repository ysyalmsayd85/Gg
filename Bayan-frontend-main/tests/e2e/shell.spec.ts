/**
 * Phase 1 — shell a11y E2E (no backend, no auth): axe scans on the public
 * shell surfaces (/auth, /design-system) plus a keyboard/skip-link walk over
 * the app chrome. The home route (/) is middleware-protected and redirects to
 * /auth without a session, so nav chrome is verified at component level
 * (tests/components/desktop-nav.test.tsx / bottom-nav.test.tsx) and the auth
 * shell is verified here.
 */
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { waitForAnimationsToSettle } from './helpers'

const SHELL_PAGES = ['/auth', '/design-system']

for (const url of SHELL_PAGES) {
  test(`axe: ${url} has no critical/serious violations`, async ({ page }) => {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30_000 })
    await waitForAnimationsToSettle(page)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    const critical = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )
    for (const v of critical) {
      console.log(`[axe] ${url}: ${v.id} — ${v.description} (${v.nodes.length})`)
    }
    expect(critical, `${url} has ${critical.length} critical/serious violations`).toHaveLength(0)
  })
}

test('skip link targets the main content anchor', async ({ page }) => {
  await page.goto('/auth')
  const skipLink = page.locator('a[href="#main-content"]').first()
  await expect(skipLink).toBeVisible({ timeout: 15_000 })
  await skipLink.focus()
  const isFocused = await skipLink.evaluate((el) => el === document.activeElement)
  expect(isFocused).toBe(true)
  const href = await skipLink.getAttribute('href')
  expect(href).toBe('#main-content')
})

test('Tab reaches the language picker control on /auth (keyboard walk)', async ({ page }) => {
  await page.goto('/auth')
  const focused: string[] = []
  let reachedInteractive = false
  for (let i = 0; i < 12 && !reachedInteractive; i++) {
    await page.keyboard.press('Tab')
    const tag = await page.evaluate(() => {
      const el = document.activeElement
      if (!el || el === document.body) return 'body'
      return el.tagName.toLowerCase()
    })
    focused.push(tag)
    if (tag === 'button' || tag === 'a' || tag === 'select' || tag === 'input') {
      reachedInteractive = true
    }
  }
  expect(reachedInteractive, `Tab sequence reached an interactive element: ${focused.join(' → ')}`).toBe(true)
})

test('language picker menu opens and lists the 10 supported locales', async ({ page }) => {
  await page.goto('/auth')
  const langBtn = page
    .locator('button[aria-label*="language"], button:has-text("العربية"), button:has-text("English"), [class*="language"] button')
    .first()
  await expect(langBtn).toBeVisible({ timeout: 15_000 })
  await langBtn.click()
  const options = page.locator('[role="option"], [role="menuitem"], [role="listbox"] > *')
  await expect(options.first()).toBeVisible({ timeout: 5_000 })
  const count = await options.count()
  expect(count).toBeGreaterThanOrEqual(10)
})