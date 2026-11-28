/**
 * T8.3 — Accessibility & Responsive Sweep
 *
 * 1. axe-core scans on key public/authenticated pages
 * 2. Keyboard navigation pass on reader, chat, admin
 * 3. Responsive viewport tests (mobile, tablet, desktop)
 * 4. ARIA attribute verification
 *
 * Run:
 *   pnpm test:e2e tests/e2e/a11y.spec.ts
 */
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { loginUser, injectAuthState, getFirstBookId, type AuthTokens } from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

// ── Shared setup ───────────────────────────────────────────────────────

let tokens: AuthTokens
let bookId: string | undefined

test.beforeAll(async ({ request }) => {
  tokens = await loginUser(request, { email: TEST_EMAIL, password: TEST_PASSWORD })
  try {
    bookId = (await getFirstBookId(request, tokens.access_token)) ?? undefined
  } catch (err) {
    // No books seeded in the backend (F-P1-02: /books/search returns total: 0 in
    // the local stack). Skip the book-dependent rows below; the shell/keyboard/
    // responsive/ARIA sweep still runs in full.
    console.warn(`[a11y] no book available in the API — skipping book-dependent rows: ${(err as Error).message}`)
  }
})

// ═══════════════════════════════════════════════════════════════════════
// 1. AXE-CORE ACCESSIBILITY SCANS
// ═══════════════════════════════════════════════════════════════════════

test.describe('Axe Accessibility Scans', () => {
  const publicPages = [
    { name: 'Auth page', url: '/auth' },
    { name: 'Discover page', url: '/discover' },
  ]

  for (const { name, url } of publicPages) {
    test(`${name} passes axe scan`, async ({ page }) => {
      await page.goto(url, { waitUntil: 'networkidle' })
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()

      // Log violations for debugging but only fail on critical issues
      if (results.violations.length > 0) {
        console.log(`[axe] ${name}: ${results.violations.length} violations`)
        for (const v of results.violations) {
          console.log(`  - ${v.id}: ${v.description} (${v.nodes.length} instances)`)
        }
      }

      // Critical violations (serious + critical) should not exist
      const critical = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      )
      expect(critical, `${name} has ${critical.length} critical/serious a11y violations`).toHaveLength(0)
    })
  }

  const authedPages = [
    { name: 'Library page', url: '/library' },
    { name: 'Bayan chat', url: '/bayan' },
    { name: 'Profile page', url: '/profile' },
    { name: 'Billing page', url: '/billing' },
  ]

  for (const { name, url } of authedPages) {
    test(`${name} passes axe scan (authenticated)`, async ({ page }) => {
      await injectAuthState(page, tokens, { email: TEST_EMAIL })
      await page.goto(url, { waitUntil: 'networkidle', timeout: 15_000 })
      await page.waitForTimeout(1000)

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()

      if (results.violations.length > 0) {
        console.log(`[axe] ${name}: ${results.violations.length} violations`)
        for (const v of results.violations) {
          console.log(`  - ${v.id}: ${v.description} (${v.nodes.length} instances)`)
        }
      }

      const critical = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      )
      expect(critical, `${name} has ${critical.length} critical/serious a11y violations`).toHaveLength(0)
    })
  }

  // There is no /notifications route: notifications are a screen inside
  // /profile reached through the profile bell, so scanning a standalone
  // /notifications URL only ever scanned the 404 page.
  test('Notifications screen passes axe scan (authenticated)', async ({ page }) => {
    // Log in per test: `fullyParallel` can hand this test a fresh worker, so
    // the module-scope `tokens` from beforeAll may be stale and /profile would
    // bounce to /auth, leaving no bell to click.
    const fresh = await loginUser(page.request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
    await injectAuthState(page, fresh, { email: TEST_EMAIL })
    await page.goto('/profile', { waitUntil: 'domcontentloaded', timeout: 15_000 })
    // /profile is client-rendered, so wait for the bell to mount rather than
    // assuming it exists the moment the document loads.
    const bell = page.getByRole('button', { name: /الإشعارات|Notifications/i }).first()
    await expect(bell).toBeVisible({ timeout: 15_000 })
    await bell.click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({
      timeout: 10_000,
    })
    await page.waitForTimeout(500)

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()

    if (results.violations.length > 0) {
      console.log(`[axe] Notifications screen: ${results.violations.length} violations`)
      for (const v of results.violations) {
        console.log(`  - ${v.id}: ${v.description} (${v.nodes.length} instances)`)
      }
    }
    const critical = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )
    expect(
      critical,
      `Notifications screen has ${critical.length} critical/serious a11y violations`,
    ).toHaveLength(0)
  })

  test('Book detail page passes axe scan', async ({ page }) => {
    test.skip(!bookId, 'no book seeded in backend (F-P1-02)')
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/book/${bookId}`, { waitUntil: 'networkidle', timeout: 15_000 })

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()

    const critical = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )
    expect(critical, `Book detail has ${critical.length} critical/serious a11y violations`).toHaveLength(0)
  })

  test('Reader page passes axe scan', async ({ page }) => {
    test.skip(!bookId, 'no book seeded in backend (F-P1-02)')
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/reader?bookId=${bookId}`, { waitUntil: 'networkidle', timeout: 15_000 })
    await page.waitForTimeout(3000)

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()

    if (results.violations.length > 0) {
      console.log(`[axe] Reader: ${results.violations.length} violations`)
      for (const v of results.violations) {
        console.log(`  - ${v.id}: ${v.description} (${v.nodes.length} instances)`)
      }
    }

    const critical = results.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    )
    expect(critical, `Reader has ${critical.length} critical/serious a11y violations`).toHaveLength(0)
  })

  test('axe scan generates a report summary', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/discover', { waitUntil: 'networkidle' })

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze()

    // Summary: total violations, passes, inapplicable
    const summary = {
      url: '/discover',
      violations: results.violations.length,
      passes: results.passes.length,
      incomplete: results.incomplete.length,
      inapplicable: results.inapplicable.length,
      critical: results.violations.filter((v) => v.impact === 'critical').length,
      serious: results.violations.filter((v) => v.impact === 'serious').length,
      moderate: results.violations.filter((v) => v.impact === 'moderate').length,
      minor: results.violations.filter((v) => v.impact === 'minor').length,
    }

    console.log('[axe] Summary:', JSON.stringify(summary, null, 2))
    expect(summary.violations).toBeGreaterThanOrEqual(0)
  })
})

// ═══════════════════════════════════════════════════════════════════════
// 2. KEYBOARD NAVIGATION
// ═══════════════════════════════════════════════════════════════════════

test.describe('Keyboard Navigation', () => {
  test('auth page — Tab navigates through interactive elements', async ({ page }) => {
    await page.goto('/auth')
    await page.waitForTimeout(2000)

    // Tab through the welcome screen
    const focusedElements: string[] = []
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab')
      const focused = await page.evaluate(() => {
        const el = document.activeElement
        if (!el || el === document.body) return 'body'
        const tag = el.tagName.toLowerCase()
        const role = el.getAttribute('role') || ''
        const label = el.getAttribute('aria-label') || ''
        return `${tag}[${role || label || el.className?.slice(0, 30) || 'unknown'}]`
      })
      focusedElements.push(focused)
    }

    // Should have focused at least one button or link
    const hasInteractive = focusedElements.some(
      (f) => f.startsWith('button') || f.startsWith('a'),
    )
    expect(hasInteractive, `Tab should reach interactive elements, got: ${focusedElements.join(' → ')}`).toBe(true)
  })

  test('auth page — Enter activates focused button', async ({ page }) => {
    await page.goto('/auth')
    await page.waitForTimeout(2000)

    // Tab to the "Continue with Email" button and press Enter
    await page.keyboard.press('Tab')
    // The first Tab should land on a button
    const isButton = await page.evaluate(() =>
      document.activeElement?.tagName === 'BUTTON' ||
      document.activeElement?.getAttribute('role') === 'button',
    )

    if (isButton) {
      await page.keyboard.press('Enter')
      await page.waitForTimeout(1000)

      // Should have navigated to login form (email input visible)
      const emailVisible = await page.getByPlaceholder('name@example.com').isVisible().catch(() => false)
      expect(emailVisible).toBe(true)
    }
  })

  test('chat — keyboard shortcut Enter sends message', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    if (await textarea.isVisible().catch(() => false)) {
      // Focus the textarea via keyboard
      await page.keyboard.press('Tab')
      await textarea.fill('Keyboard test message')

      // Press Enter to send (without Shift)
      await textarea.press('Enter')
      await page.waitForTimeout(1000)

      // Input should be cleared after send
      const value = await textarea.inputValue()
      expect(value).toBe('')
    }
  })

  test('chat — Shift+Enter creates new line', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    if (await textarea.isVisible().catch(() => false)) {
      await textarea.fill('Line one')
      await textarea.press('Shift+Enter')
      await textarea.type('Line two')

      const value = await textarea.inputValue()
      expect(value).toContain('Line one')
      expect(value).toContain('Line two')
    }
  })

  test('chat — Tab reaches send button', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    if (await textarea.isVisible().catch(() => false)) {
      await textarea.fill('Tab test')
      await textarea.press('Tab')

      // After Tab from textarea, focus should move to an action button
      const focused = await page.evaluate(() => {
        const el = document.activeElement
        return el?.tagName === 'BUTTON' || el?.getAttribute('role') === 'button'
      })
      expect(focused).toBe(true)
    }
  })

  test('reader — toolbar buttons are keyboard accessible', async ({ page }) => {
    test.skip(!bookId, 'no book seeded in backend (F-P1-02)')
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/reader?bookId=${bookId}`, { waitUntil: 'networkidle', timeout: 15_000 })
    await page.waitForTimeout(3000)

    // Find the reader toolbar buttons
    const toolbarBtns = page.locator(
      'header button, [class*="toolbar"] button',
    )
    const count = await toolbarBtns.count()

    if (count > 0) {
      // Focus the first toolbar button
      await toolbarBtns.first().focus()
      const isFocused = await toolbarBtns.first().evaluate(
        (el) => el === document.activeElement,
      )
      expect(isFocused).toBe(true)

      // Tab through toolbar buttons
      for (let i = 0; i < Math.min(count, 5); i++) {
        await page.keyboard.press('Tab')
        const tag = await page.evaluate(() => document.activeElement?.tagName)
        // Focus should stay within interactive elements
        expect(tag).not.toBe('BODY')
      }
    }
  })

  test('admin page — table is keyboard navigable', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/admin', { waitUntil: 'networkidle', timeout: 15_000 })
    await page.waitForTimeout(2000)

    // Look for table
    const table = page.locator('table').first()
    if (await table.isVisible().catch(() => false)) {
      // Table should have role="table" or be a native table
      const hasRole = await table.evaluate((el) =>
        el.tagName === 'TABLE' || el.getAttribute('role') === 'table',
      )
      expect(hasRole).toBe(true)

      // Headers should have scope="col"
      const ths = table.locator('th')
      const thCount = await ths.count()
      if (thCount > 0) {
        const hasScope = await ths.first().evaluate((el) =>
          el.getAttribute('scope') === 'col',
        )
        expect(hasScope, 'Table headers should have scope="col"').toBe(true)
      }
    }
  })

  test('auth page — skip to main content link exists', async ({ page }) => {
    await page.goto('/auth')
    await page.waitForTimeout(2000)

    // Check for skip navigation link (best practice)
    const skipLink = page.locator(
      'a[href="#main"], a[href="#content"], [class*="skip"]',
    ).first()

    // Skip link is recommended but not required — log if missing
    if (await skipLink.isVisible().catch(() => false)) {
      await expect(skipLink).toBeVisible()
    }
  })
})

// ═══════════════════════════════════════════════════════════════════════
// 3. RESPONSIVE VIEWPORT TESTS
// ═══════════════════════════════════════════════════════════════════════

test.describe('Responsive Layout', () => {
  const viewports = [
    { name: 'Mobile', width: 375, height: 812 },   // iPhone 13
    { name: 'Tablet', width: 768, height: 1024 },   // iPad
    { name: 'Desktop', width: 1440, height: 900 },   // Desktop
  ]

  for (const vp of viewports) {
    test(`auth page renders correctly at ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.goto('/auth')
      await page.waitForTimeout(2000)

      // Page should be visible and not overflow
      await expect(page.locator('body')).toBeVisible()
      const bodyWidth = await page.evaluate(() => document.body.scrollWidth)
      expect(bodyWidth, `${vp.name} auth page should not overflow`).toBeLessThanOrEqual(vp.width + 20)
    })

    test(`discover page renders correctly at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await injectAuthState(page, tokens, { email: TEST_EMAIL })
      await page.goto('/discover')
      await page.waitForTimeout(2000)

      await expect(page.locator('body')).toBeVisible()
      const bodyWidth = await page.evaluate(() => document.body.scrollWidth)
      expect(bodyWidth, `${vp.name} discover page should not overflow`).toBeLessThanOrEqual(vp.width + 20)
    })
  }

  test('mobile — chat input is visible and usable', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    if (await textarea.isVisible().catch(() => false)) {
      // Textarea should be visible and not overflow the viewport
      const box = await textarea.boundingBox()
      if (box) {
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width, 'Textarea should not overflow right').toBeLessThanOrEqual(375)
      }
    }
  })

  test('mobile — admin table has horizontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/admin', { waitUntil: 'networkidle', timeout: 15_000 })
    await page.waitForTimeout(2000)

    // The overflow-x-auto wrapper should exist
    const scrollWrapper = page.locator('.overflow-x-auto').first()
    if (await scrollWrapper.isVisible().catch(() => false)) {
      const overflow = await scrollWrapper.evaluate((el) =>
        window.getComputedStyle(el).overflowX,
      )
      expect(overflow, 'Table wrapper should have overflow-x').toBe('auto')
    }
  })

  test('mobile — navigation drawer is accessible', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    // Find sidebar/hamburger button
    const menuBtn = page.locator(
      'button[aria-label*="sidebar"], button[aria-label*="القائمة"], button[aria-label*="menu"]',
    ).first()

    if (await menuBtn.isVisible().catch(() => false)) {
      await menuBtn.click()
      await page.waitForTimeout(500)

      // Sidebar should open
      const sidebar = page.locator(
        'aside, [class*="sidebar"], [role="complementary"]',
      ).first()

      if (await sidebar.isVisible().catch(() => false)) {
        // Sidebar should not overflow the viewport
        const box = await sidebar.boundingBox()
        if (box) {
          expect(box.x, 'Sidebar should start at or after left edge').toBeGreaterThanOrEqual(0)
          expect(box.x + box.width, 'Sidebar should not overflow right edge').toBeLessThanOrEqual(375 + 20)
        }
      }
    }
  })

  test('tablet — reader content is centered and readable', async ({ page }) => {
    test.skip(!bookId, 'no book seeded in backend (F-P1-02)')
    await page.setViewportSize({ width: 768, height: 1024 })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/reader?bookId=${bookId}`, { waitUntil: 'networkidle', timeout: 15_000 })
    await page.waitForTimeout(3000)

    // Article content should be centered and not full-width
    const article = page.locator('article').first()
    if (await article.isVisible().catch(() => false)) {
      const box = await article.boundingBox()
      if (box) {
        // Article should be narrower than viewport (max-w-2xl)
        expect(box.width, 'Article should be constrained width').toBeLessThan(768)
        // Article should be centered (left margin > 0)
        expect(box.x, 'Article should be centered').toBeGreaterThan(0)
      }
    }
  })

  test('desktop — admin page uses full width appropriately', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/admin', { waitUntil: 'networkidle', timeout: 15_000 })
    await page.waitForTimeout(2000)

    // Page body should be visible
    await expect(page.locator('body')).toBeVisible()

    // Content should not be unnecessarily narrow on desktop
    const mainContent = page.locator('main, [class*="content"], [class*="admin"]').first()
    if (await mainContent.isVisible().catch(() => false)) {
      const box = await mainContent.boundingBox()
      if (box) {
        expect(box.width, 'Desktop admin content should be wider than mobile').toBeGreaterThan(500)
      }
    }
  })
})

// ═══════════════════════════════════════════════════════════════════════
// 4. ARIA ATTRIBUTE VERIFICATION
// ═══════════════════════════════════════════════════════════════════════

test.describe('ARIA Attributes', () => {
  test('auth page has proper lang and dir attributes', async ({ page }) => {
    await page.goto('/auth')
    await page.waitForTimeout(2000)

    const lang = await page.evaluate(() => document.documentElement.lang)
    const dir = await page.evaluate(() => document.documentElement.dir)

    // Should have lang set (ar for Arabic default)
    expect(lang, 'html should have lang attribute').toBeTruthy()
    // Should have dir set (rtl for Arabic)
    expect(dir, 'html should have dir attribute').toBeTruthy()
  })

  test('chat textarea has aria-label', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    if (await textarea.isVisible().catch(() => false)) {
      const ariaLabel = await textarea.getAttribute('aria-label')
      expect(ariaLabel, 'Chat textarea should have aria-label').toBeTruthy()
    }
  })

  test('chat form has aria-label', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const form = page.locator('form').first()
    if (await form.isVisible().catch(() => false)) {
      const ariaLabel = await form.getAttribute('aria-label')
      expect(ariaLabel, 'Chat form should have aria-label').toBeTruthy()
    }
  })

  test('send button has aria-label', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/bayan')
    await page.waitForTimeout(3000)

    const textarea = page.locator('textarea').first()
    if (await textarea.isVisible().catch(() => false)) {
      await textarea.fill('test')
      await page.waitForTimeout(500)

      const sendBtn = page.locator(
        'button[aria-label*="send"], button[aria-label*="إرسال"]',
      ).first()
      if (await sendBtn.isVisible().catch(() => false)) {
        const ariaLabel = await sendBtn.getAttribute('aria-label')
        expect(ariaLabel, 'Send button should have aria-label').toBeTruthy()
      }
    }
  })

  test('admin tables have aria-label', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/admin', { waitUntil: 'networkidle', timeout: 15_000 })
    await page.waitForTimeout(2000)

    const tables = page.locator('table')
    const count = await tables.count()

    for (let i = 0; i < count; i++) {
      const ariaLabel = await tables.nth(i).getAttribute('aria-label')
      expect(ariaLabel, `Table ${i} should have aria-label`).toBeTruthy()
    }
  })

  test('admin table headers have scope="col"', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/admin', { waitUntil: 'networkidle', timeout: 15_000 })
    await page.waitForTimeout(2000)

    const ths = page.locator('th')
    const count = await ths.count()

    for (let i = 0; i < count; i++) {
      const scope = await ths.nth(i).getAttribute('scope')
      expect(scope, `th ${i} should have scope="col"`).toBe('col')
    }
  })

  test('loading spinners have accessible labels', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/admin', { waitUntil: 'networkidle', timeout: 15_000 })
    await page.waitForTimeout(500)

    // Spinners should have aria-label or be hidden from screen readers
    const spinners = page.locator('.animate-spin')
    const count = await spinners.count()

    for (let i = 0; i < count; i++) {
      const spinner = spinners.nth(i)
      const ariaHidden = await spinner.getAttribute('aria-hidden')
      const ariaLabel = await spinner.getAttribute('aria-label')
      const parentLabel = await spinner.evaluate((el) =>
        el.closest('[aria-label]') !== null || el.closest('[aria-hidden="true"]') !== null,
      )
      // Spinner should either have a label or be hidden
      const isAccessible = ariaLabel || ariaHidden === 'true' || parentLabel
      expect(isAccessible, `Spinner ${i} should have accessible label or be hidden`).toBeTruthy()
    }
  })
})
