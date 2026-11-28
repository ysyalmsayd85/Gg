import { test, expect, type Page } from '@playwright/test'
import {
  arScannedBook,
  urScannedBook,
  arEmptyParagraphBook,
  arTruncatedParagraphBook,
  arScannedBookMeta,
  urScannedBookMeta,
  type ScannedBookFixture,
} from '../../lib/dev-fixtures/reader-data'

// FP-1 acceptance: e2e render QA over the known scanned books defined in
// lib/dev-fixtures/reader-data.ts (Arabic + Urdu). The backend is NEVER
// contacted: auth, content, bookmarks, notes and reading-progress are all
// served through route interception so the test asserts the reader's own
// rendering of the canonical BookContentResponse fixture.
//
// Coverage:
//  - Arabic scanned book: RTL surface, Tashkeel preserved verbatim in the
//    paragraph DOM, word-level segmentation (line-wrapping), page footer, and
//    the chapter boundary switching after scrolling into chapter 2.
//  - Urdu scanned book: same RTL/page guarantees for Nastaliq text.
//  - FP-1.3: a book with an empty paragraph and one with a truncated
//    (dangling-tatweel) paragraph surface the integrity error and never render.

const CONTENT_AREA = 'منطقة المحتوى'
const CONTENT_INTEGRITY_ERROR = 'محتوى الكتاب يبدو تالفًا أو مقطوعًا ولا يمكن عرضه بأمان'
const BISMILLAH_TASHKEEL = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ'
const URDU_FIRST_LINE = 'پاکستان ایک خوبصورت ملک ہے'

const REFRESH_TOKEN = 'e2e-refresh-token'
const USER = { id: 'e2e-user', email: 'reader@e2e.test', name: 'E2E Reader', is_verified: true }

function makeAccessToken(sub: string): string {
  const enc = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  return `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc({ sub, exp: now + 24 * 3600, iat: now })}.${enc({})}`
}

const ACCESS_TOKEN = makeAccessToken('e2e-user')

// Seed the persisted refresh token + cached user BEFORE any app script runs so
// AuthInit's checkAuthState() finds a session and refreshes via the intercepted
// endpoint instead of bouncing /reader to /auth.
//
// The refresh cookie is mandatory, not optional: middleware.ts gates protected
// routes on the *presence* of the httpOnly `bayan_refresh` cookie
// (middleware.ts:90), and it runs on the server before any page script. Writing
// only sessionStorage/localStorage therefore redirects /reader to /auth and the
// content stub is never requested — which is how these four specs failed while
// asserting on the login page. helpers.injectAuthState does the same thing.
async function authenticate(page: Page): Promise<void> {
  // page.url() is "about:blank" before the first navigation, so derive the host
  // from the same BASE_URL the Playwright config uses.
  const host = new URL(
    process.env.BASE_URL || 'http://localhost:3000',
  ).hostname
  await page.context().addCookies([
    {
      name: 'bayan_refresh',
      value: REFRESH_TOKEN,
      domain: host,
      path: '/',
      sameSite: 'Strict',
      httpOnly: true,
    },
  ])
  await page.addInitScript(
    ({ refreshToken, user }) => {
      sessionStorage.setItem('bayan_refresh_token', refreshToken)
      localStorage.setItem('bayan_user', JSON.stringify(user))
    },
    { refreshToken: REFRESH_TOKEN, user: USER },
  )
}

// next.config.mjs deliberately strips localhost API origins from the dev CSP
// connect-src, which would otherwise block the mocked backend at
// http://localhost:8000 before Playwright can intercept it. Bypassing CSP is
// scoped to this spec only.
test.use({ bypassCSP: true, viewport: { width: 480, height: 720 } })

async function stubReaderEndpoints(
  page: Page,
  book: ScannedBookFixture,
  meta?: { id: number; title: string; author: string; language: string; pages: number },
): Promise<void> {
  const bookId = String(book.book_id)

  await page.route('**/api/v1/auth/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ access_token: ACCESS_TOKEN, refresh_token: REFRESH_TOKEN }),
    }),
  )

  await page.route('**/api/v1/users/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(USER) }),
  )

  // The app shell fetches the billing summary on mount. Left unstubbed, the real
  // backend answers 401 for this spec's fabricated token and the axios
  // interceptor treats any 401 as "session expired" — it clears the session and
  // redirects to /auth *after* auth and content have already resolved, so every
  // assertion in these specs ran against the login page. Serve an empty
  // subscription so the shell stays authenticated.
  await page.route('**/api/v1/billing/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ subscription: null, plan: 'free', history: [], items: [], total: 0 }),
    }),
  )

  // Any endpoint the shell hits that is NOT stubbed here reaches the real
  // backend, which rejects this spec's fabricated token with
  // code=TOKEN_INVALID. The axios interceptor treats that as a dead session: it
  // clears the tokens and fires auth:logout, redirecting /reader to /auth
  // *after* auth and content have already resolved — so every assertion below
  // silently ran against the login page. /vocabulary is one such caller
  // (shell vocabulary count). Keep this list in sync with new shell callers.
  await page.route('**/api/v1/vocabulary**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ words: [], items: [], total: 0 }),
    }),
  )

  // Layout-level admin/permissions probe — serve an empty surface.
  await page.route('**/api/v1/roles/permissions', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ permissions: [], roles: [] }) }),
  )

  await page.route(`**/api/v1/books/${bookId}/content`, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(book) }),
  )

  if (meta) {
    await page.route(`**/api/v1/books/${bookId}`, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(meta) }),
    )
    await page.route(`**/api/v1/books/${bookId}/bookmarks`, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ bookmarks: [], total: 0 }) }),
    )
    await page.route(`**/api/v1/books/${bookId}/notes`, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ notes: [], total: 0 }) }),
    )
  }

  // No saved position server-side (404) and tolerate the debounced PUT from
  // useReadingSync.
  await page.route('**/api/v1/users/me/reading-progress/**', (route) => {
    if (route.request().method() === 'GET') {
      return route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'no saved position' }),
      })
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ book_id: book.book_id, page: 1, updated_at: new Date().toISOString() }),
    })
  })
}

async function openReader(page: Page, bookId: number): Promise<Page> {
  await page.goto(`/reader?bookId=${bookId}`)
  await expect(page).not.toHaveURL(/auth/, { timeout: 15_000 })
  // The reading surface only renders after auth + content resolve; the error
  // branch renders no region, so corrupt-content specs wait for the message
  // instead of calling this helper.
  await expect(page.getByRole('region', { name: CONTENT_AREA })).toBeVisible({ timeout: 30_000 })
  return page
}

async function openCorruptReader(page: Page, bookId: number): Promise<Page> {
  await page.goto(`/reader?bookId=${bookId}`)
  await expect(page).not.toHaveURL(/auth/, { timeout: 15_000 })
  await expect(page.getByText(CONTENT_INTEGRITY_ERROR)).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('article')).toHaveCount(0)
  return page
}

test.describe('FP-1 acceptance: reader render QA for scanned books', () => {
  test('Arabic scanned book: RTL surface, Tashkeel preservation, line-wrapping, page + chapter boundaries', async ({ page }) => {
    await authenticate(page)
    await stubReaderEndpoints(page, arScannedBook, arScannedBookMeta)
    await openReader(page, arScannedBook.book_id)

    // RTL reading surface hosts the content region.
    await expect(page.locator('div.fixed.inset-0[dir="rtl"]')).toHaveCount(1)

    // Book header: author, title, and the first chapter label.
    await expect(page.locator('article h1')).toHaveText(arScannedBookMeta.title)
    await expect(page.locator('article header p').filter({ hasText: 'الفصل' })).toHaveText(
      `الفصل — ${arScannedBook.chapters[0].title}`,
    )

    // All canonical paragraphs are rendered.
    const paragraphs = page.locator('article p[data-paragraph-index]')
    await expect(paragraphs).toHaveCount(arScannedBook.paragraphs.length)

    // Tashkeel is preserved verbatim (diacritics must survive OCR→render).
    const first = page.locator('article [data-paragraph-index="0"]')
    await expect(first).toContainText(BISMILLAH_TASHKEEL)

    // Word-level segmentation proves the text is flowed, not one blob.
    expect(await first.locator('[data-word-index]').count()).toBeGreaterThan(3)

    // Line-wrapping: the paragraph must occupy more than a single line height.
    const wraps = await first.evaluate(
      (el) => el.clientHeight > parseFloat(getComputedStyle(el).lineHeight) * 1.5,
    )
    expect(wraps).toBe(true)

    // Page footer starts at page 1 (saved position is 1, total = 3).
    await expect(page.getByText('— صفحة 1 —')).toBeVisible()

    // Chapter boundary: scrolling to the bottom lands in chapter 2.
    const region = page.getByRole('region', { name: CONTENT_AREA })
    await region.evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    await expect(page.locator('article header p').filter({ hasText: 'الفصل' })).toHaveText(
      `الفصل — ${arScannedBook.chapters[1].title}`,
      { timeout: 5_000 },
    )
  })

  test('Urdu scanned book renders RTL with correct pages and chapter', async ({ page }) => {
    await authenticate(page)
    await stubReaderEndpoints(page, urScannedBook, urScannedBookMeta)
    await openReader(page, urScannedBook.book_id)

    await expect(page.locator('div.fixed.inset-0[dir="rtl"]')).toHaveCount(1)
    await expect(page.locator('article h1')).toHaveText(urScannedBookMeta.title)

    const paragraphs = page.locator('article p[data-paragraph-index]')
    await expect(paragraphs).toHaveCount(urScannedBook.paragraphs.length)

    await expect(page.locator('article [data-paragraph-index="0"]')).toContainText(URDU_FIRST_LINE)
    await expect(page.locator('article header p').filter({ hasText: 'الفصل' })).toHaveText(
      `الفصل — ${urScannedBook.chapters[0].title}`,
    )
    await expect(page.getByText('— صفحة 1 —')).toBeVisible()
  })

  test('empty paragraph surfaces the content-integrity error instead of rendering', async ({ page }) => {
    await authenticate(page)
    await stubReaderEndpoints(page, arEmptyParagraphBook)
    await openCorruptReader(page, arEmptyParagraphBook.book_id)
  })

  test('truncated (dangling-tatweel) paragraph surfaces the content-integrity error', async ({ page }) => {
    await authenticate(page)
    await stubReaderEndpoints(page, arTruncatedParagraphBook)
    await openCorruptReader(page, arTruncatedParagraphBook.book_id)
  })
})