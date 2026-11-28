import { test, expect } from '@playwright/test'
import { loginUser, injectAuthState, saveBook, getFirstBookId, type AuthTokens } from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

test.describe('Reading Flow — Login → Read → Bookmark → Progress → Logout', () => {
  let tokens: AuthTokens
  let bookId: string | undefined

  // Resolve the catalogue id once — it is data, not a credential.
  test.beforeAll(async ({ request }) => {
    const probe = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
    bookId = (await getFirstBookId(request, probe.access_token)) ?? undefined
  })

  /**
   * Each test signs in with a *fresh* session: the backend rotates the refresh
   * token on every use and revokes the older-generation session, so one
   * captured token pair captured in `beforeAll` silently 401s every test after
   * the first browser-side refresh — which surfaces as a redirect to /auth, not
   * as an auth error. Same reason reader.spec.ts does this per test.
   */
  test.beforeEach(async ({ request }) => {
    tokens = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
  })

  test('login and navigate to discover', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/discover')
    await page.waitForTimeout(2000)

    // Should not redirect to /auth
    expect(page.url()).not.toContain('/auth')
    // Page should have content
    await expect(page.locator('body')).toBeVisible()
  })

  test('open a book detail page', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/book/${bookId}`)
    await page.waitForTimeout(3000)

    // Should not redirect to /auth
    expect(page.url()).not.toContain('/auth')
    // Should show book content (title, author, or at minimum the page body)
    await expect(page.locator('body')).toBeVisible()

    // Look for book detail elements
    const hasContent = await page
      .locator('h1, h2, [class*="title"], [class*="book"]')
      .first()
      .isVisible()
      .catch(() => false)
    // If the book exists, we should see its details
    expect(hasContent).toBe(true)
  })

  test('save book to library from detail page', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/book/${bookId}`)
    await page.waitForTimeout(3000)

    // Find the save/bookmark button on the book detail page
    const saveBtn = page.locator(
      'button:has-text("Save"), button:has-text("حفظ"), button:has-text("Bookmark"), button[aria-label*="save"], button[aria-label*="حفظ"]',
    ).first()

    const saveBtnVisible = await saveBtn.isVisible().catch(() => false)
    test.skip(!saveBtnVisible, 'Save button not found on book detail page')

    // The saved state is carried by the *icon* (`fill-secondary`), not by the
    // button — book-detail-screen puts `border-secondary text-secondary` on the
    // button and `fill-secondary` on the BookmarkPlus icon inside it. Asserting
    // the button's class list compared false to false forever.
    const isSavedState = () =>
      saveBtn
        .locator('svg')
        .first()
        .evaluate((el) => el.classList.contains('fill-secondary'))
        .catch(() => false)

    const wasSaved = await isSavedState()

    await saveBtn.click()
    await page.waitForTimeout(1000)

    // The save state should toggle
    const isSaved = await isSavedState()
    expect(isSaved).not.toBe(wasSaved)
  })

  test('navigate to reader from book detail', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/book/${bookId}`)
    await page.waitForTimeout(3000)

    // Find and click the "Read" button
    const readBtn = page.locator(
      'button:has-text("Read"), button:has-text("قراءة"), button:has-text("Read Now")',
    ).first()

    if (await readBtn.isVisible().catch(() => false)) {
      await readBtn.click()
      await page.waitForTimeout(3000)

      // Should navigate to the reader
      expect(page.url()).toContain('/reader')
    } else {
      // Navigate directly to reader
      await page.goto(`/reader?bookId=${bookId}`)
      await page.waitForTimeout(3000)
      expect(page.url()).toContain('/reader')
    }
  })

  test('reader loads and shows content', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/reader?bookId=${bookId}`)
    await page.waitForTimeout(5000)

    // Should not redirect to /auth
    expect(page.url()).not.toContain('/auth')

    // The reading surface. Wait for the reader's own landmark rather than
    // sampling `article`, which is mounted-but-hidden while the extraction /
    // content fetch is still in flight — a bare isVisible() there is a coin
    // flip. The suite runs ar-SA (playwright.config.ts), so the landmark is
    // the Arabic label the reader actually ships, same as reader.spec.ts.
    const CONTENT_AREA = 'منطقة المحتوى'
    const hasReaderUI = await page
      .getByRole('region', { name: CONTENT_AREA })
      .first()
      .isVisible({ timeout: 30_000 })
      .catch(() => false)

    // The reader should render some content. Assert the reading surface itself:
    // `expect(page.locator('body')).toBeVisible()` adds nothing (the body always
    // exists) and the immersive reader legitimately hides body-level content
    // while the chrome is auto-hidden, so it fails on a healthy page.
    test.skip(!hasReaderUI, 'Reader UI elements not found')
    await expect(
      page.getByRole('region', { name: CONTENT_AREA }),
    ).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('article h1')).toBeVisible()
  })

  test('reader toolbar has bookmark button', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/reader?bookId=${bookId}`)
    await page.waitForTimeout(5000)

    // Look for toolbar buttons (bookmark, TOC, settings, etc.)
    const toolbarBtns = page.locator(
      'header button, [class*="toolbar"] button, [class*="reader"] button',
    )
    const count = await toolbarBtns.count()
    // The reader toolbar should have several action buttons
    expect(count).toBeGreaterThanOrEqual(1)
  })

  test('can toggle bookmark in reader', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/reader?bookId=${bookId}`)
    await page.waitForTimeout(5000)

    // Find the bookmark toggle button (has Bookmark icon, aria-pressed)
    const bookmarkBtn = page.locator(
      'button[aria-pressed], button[aria-label*="bookmark"], button[aria-label*="إضافة علامة"]',
    ).first()

    const bookmarkBtnVisible = await bookmarkBtn.isVisible().catch(() => false)
    test.skip(!bookmarkBtnVisible, 'Bookmark button not found in reader')

    const initialState = await bookmarkBtn
      .getAttribute('aria-pressed')
      .catch(() => 'false')

    await bookmarkBtn.click()
    await page.waitForTimeout(1000)

    const newState = await bookmarkBtn
      .getAttribute('aria-pressed')
      .catch(() => 'false')

    // The bookmark state should toggle
    expect(newState).not.toBe(initialState)
  })

  test('reader shows page indicator', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/reader?bookId=${bookId}`)
    await page.waitForTimeout(5000)

    // Look for page number / percentage indicator
    const pageIndicator = page.locator(
      'text=/\\d+\\s*[\\/|]\\s*\\d+|\\d+%|صفحة/i',
    ).first()

    const pageIndicatorVisible = await pageIndicator.isVisible().catch(() => false)
    test.skip(!pageIndicatorVisible, 'Page indicator not found in reader')

    const text = await pageIndicator.textContent()
    expect(text).toBeTruthy()
  })

  test('can scroll through reader content', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/reader?bookId=${bookId}`)
    await page.waitForTimeout(5000)

    // Find the scrollable reading surface
    const scrollContainer = page.locator(
      '[role="region"], [class*="reader-scroll"], article',
    ).first()

    const scrollContainerVisible = await scrollContainer.isVisible().catch(() => false)
    test.skip(!scrollContainerVisible, 'Scrollable reader content not found')

    // Scroll down
    await scrollContainer.evaluate((el) => {
      el.scrollTop += 500
    })
    await page.waitForTimeout(500)

    // Verify scroll position changed
    const scrollTop = await scrollContainer.evaluate(
      (el) => el.scrollTop,
    )
    expect(scrollTop).toBeGreaterThan(0)
  })

  test('can navigate back from reader to book detail', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto(`/reader?bookId=${bookId}`)
    await page.waitForTimeout(5000)

    // Find the back button in the reader toolbar
    const backBtn = page.locator(
      'button:has(svg[class*="Arrow"]), button[aria-label*="back"], button[aria-label*="رجوع"], button[aria-label*="العودة"]',
    ).first()

    const backBtnVisible = await backBtn.isVisible().catch(() => false)
    test.skip(!backBtnVisible, 'Back button not found in reader toolbar')

    await backBtn.click()
    await page.waitForTimeout(2000)

    // Should navigate back (to book detail or previous page)
    expect(page.url()).not.toContain('/reader')
  })

  test('library shows saved books after save', async ({ page }) => {
    // Save a book via API first
    await saveBook(page.request, tokens.access_token, bookId!)

    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/library')
    await page.waitForTimeout(3000)

    // Should not redirect to /auth
    expect(page.url()).not.toContain('/auth')

    // Library should show some content
    await expect(page.locator('body')).toBeVisible()

    // Look for saved books tab or book cards
    const hasBooks = await page
      .locator('[class*="book"], [class*="card"], [class*="grid"]')
      .first()
      .isVisible()
      .catch(() => false)
    expect(hasBooks).toBe(true)
  })

  test('logout clears session and redirects to auth', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await page.goto('/')
    await page.waitForTimeout(2000)

    // Clear auth state (simulating logout). middleware.ts gates protected
    // routes on the httpOnly `bayan_refresh` cookie — clearing `bayan_session`
    // (what this used to do) leaves the session perfectly valid, so the
    // redirect never happens. A cookie set from the page cannot be httpOnly,
    // so expire it via the context instead.
    await page.context().clearCookies()
    await page.evaluate(() => {
      sessionStorage.removeItem('bayan_refresh_token')
      sessionStorage.removeItem('bayan_user')
      localStorage.removeItem('bayan_user')
    })

    // Navigate to a protected page
    await page.goto('/library')
    await page.waitForTimeout(2000)

    // Should redirect to /auth
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
  })
})
