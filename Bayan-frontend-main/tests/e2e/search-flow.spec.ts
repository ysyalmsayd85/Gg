import { test, expect, type Page, type APIRequestContext } from '@playwright/test'
import { loginUser, injectAuthState, getFirstBookId, gotoAuthenticated, API_BASE } from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

/**
 * The search/filter surface is the explorer at `/explore` — `/discover` is the
 * editorial feed and intentionally has no search input. Every selector below is
 * pinned to the control's stable `aria-label` so a copy change in the UI does
 * not silently turn an assertion into a no-op.
 */
const SEARCH_INPUT = 'input[aria-label="بحث"]'
const FILTER_BUTTON = 'button[aria-label="فلاتر متقدمة"]'
const SORT_SELECT = 'select[aria-label="ترتيب حسب"]'
const BACK_TO_BROWSE = 'button[aria-label="العودة للتصفح"]'
const REVIEW_FORM = 'form[aria-label="نموذج كتابة مراجعة"]'

/** Category mode shows a breadcrumb + "Browse" control, not the search back button. */
const CATEGORY_BROWSE = 'button:has-text("تصفح")'

/** Open the explorer and wait past the client-side fetch of books/categories. */
async function gotoExplore(page: Page, query = '') {
  await gotoAuthenticated(page, `/explore${query}`)
  // The landing screen renders dev fixtures first and swaps in the real
  // payload when it resolves, replacing the card nodes. Wait for that swap so
  // a card located on landing mode cannot be detached mid-click.
  await page.waitForLoadState('networkidle')
}

test.describe('Search Flow — Search → Filter → Open → Review → Collection', () => {
  let bookId: string | undefined
  /** A term guaranteed to match the seeded corpus, so results mode is non-empty. */
  let hit = ''

  test.beforeAll(async ({ request }) => {
    const tokens = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
    bookId = (await getFirstBookId(request, tokens.access_token)) ?? undefined

    // Search is full-text over the real corpus, so an arbitrary query can
    // legitimately return nothing. Derive the term from a book that the API
    // actually returns, which keeps this spec deterministic against any seed.
    for (const q of ['Deep', 'a', 'أ', 'e', 'o']) {
      const res = await request.get('http://localhost:8000/api/v1/books/search', {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
        params: { q, page_size: 1 },
      })
      if (!res.ok()) continue
      const data = await res.json()
      if ((data.results || [])[0]) {
        hit = q
        break
      }
    }
    if (!hit) throw new Error('Seeded corpus returned no searchable book')
  })

  /**
   * Authenticate a *fresh* session and inject it.
   *
   * This deliberately does not reuse one captured token pair across the suite.
   * The backend rotates the refresh token on every use and revokes the whole
   * session when a token from an older generation is presented
   * ("REUSE DETECTED ... Revoking session"). Replaying a single captured token
   * therefore works for exactly one page load and silently bounces every later
   * test to /auth. Logging in per test matches how a real session behaves.
   */
  async function signIn(page: Page, request: APIRequestContext) {
    const tokens = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
  }

  test('explorer redirects to auth when not authenticated', async ({ page }) => {
    await page.context().clearCookies()
    await page.goto('/explore')
    await expect(page).toHaveURL(/\/auth/)
  })

  test('search input is visible and accepts text', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page)

    const searchInput = page.locator(SEARCH_INPUT)
    await expect(searchInput).toBeVisible()
    await searchInput.fill('فقه')
    await expect(searchInput).toHaveValue('فقه')
  })

  test('search triggers URL change with query param', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page)

    const searchInput = page.locator(SEARCH_INPUT)
    await expect(searchInput).toBeVisible()
    await searchInput.fill('تاريخ')
    await searchInput.press('Enter')
    await expect(page).toHaveURL(/[?&]q=/)
  })

  test('search results render for a valid query', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page, '?q=' + encodeURIComponent(hit))

    // Results mode replaces the landing hero with the sort control.
    await expect(page.locator(SORT_SELECT)).toBeVisible()
    await expect(page.locator(BACK_TO_BROWSE)).toBeVisible()
    // A non-zero result count is reported, and at least one card is offered.
    await expect(page.getByText(/نتيجة|نتيجة|results?/i).first()).toBeVisible()
    await expect(page.locator('button[aria-label^="فتح كتاب"]').first()).toBeVisible()
  })

  test('empty search shows an explicit no-results state', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page, '?q=xyznonexistentbook12345')

    // Still in results mode...
    await expect(page.locator(SORT_SELECT)).toBeVisible()
    // ...but with a real empty state rather than a blank grid.
    await expect(page.getByText('لا توجد نتائج', { exact: false }).first()).toBeVisible()
    await expect(page.getByText(/جرّب كلمات بحث مختلفة/).first()).toBeVisible()
    await expect(page.locator('button[aria-label^="فتح كتاب"]')).toHaveCount(0)
  })

  test('filter button opens advanced filter drawer', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page)

    const filterBtn = page.locator(FILTER_BUTTON)
    await expect(filterBtn).toBeVisible()
    await filterBtn.click()

    const drawer = page.locator('[role="dialog"]')
    await expect(drawer).toBeVisible()
  })

  test('filter drawer shows categories, language and year controls', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page)
    await page.locator(FILTER_BUTTON).click()

    const drawer = page.locator('[role="dialog"]')
    await expect(drawer).toBeVisible()
    await expect(drawer.getByText('التصنيفات', { exact: false }).first()).toBeVisible()
    await expect(drawer.getByText('اللغة', { exact: false }).first()).toBeVisible()
    await expect(drawer.getByText('سنة النشر', { exact: false }).first()).toBeVisible()
    // Year-range slider exposes two draggable handles.
    await expect(drawer.locator('input[type="range"]')).toHaveCount(2)
    // And the round-trip actions.
    await expect(drawer.getByRole('button', { name: 'إعادة تعيين' })).toBeVisible()
    await expect(drawer.getByRole('button', { name: 'عرض النتائج' })).toBeVisible()
  })

  test('selecting a category in the drawer round-trips to the URL', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page)
    await page.locator(FILTER_BUTTON).click()

    const drawer = page.locator('[role="dialog"]')
    // Expand the first top-level category, then pick one of its children.
    await drawer.getByRole('button', { name: 'طي' }).first().click()
    const child = drawer.getByRole('button', { name: 'القرآن الكريم وتفاسيره' }).first()
    await child.click()
    await drawer.getByRole('button', { name: 'عرض النتائج' }).click()

    await expect(page).toHaveURL(/[?&]cats=/)
  })

  test('sort dropdown round-trips to the URL', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page, '?q=' + encodeURIComponent(hit))

    const sortSelect = page.locator(SORT_SELECT)
    await expect(sortSelect).toBeVisible()
    await sortSelect.selectOption('title')
    await expect(page).toHaveURL(/[?&]sort=title/)
  })

  test('category mode renders results for ?category=', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page, '?category=11')

    // Category mode is a distinct third mode: a breadcrumb plus a "Browse"
    // control, and no search sort toolbar.
    await expect(page.locator(CATEGORY_BROWSE).first()).toBeVisible()
    await expect(page.locator('button[aria-label^="فتح كتاب"]').first()).toBeVisible()
    await expect(page.locator(SORT_SELECT)).toHaveCount(0)
  })

  test('opening a book from search results navigates to its detail page', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page, '?q=' + encodeURIComponent(hit))

    const openBook = page.locator('button[aria-label^="فتح كتاب"]').first()
    await expect(openBook).toBeVisible()
    await openBook.click()

    // Results mode hands the id to the router (handleOpenBook), so the detail
    // page is what opens — unlike landing mode, which shows the preview sheet.
    await expect(page).toHaveURL(/\/book\/[0-9a-f-]+/)
  })

  test('landing-mode card opens the preview sheet', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page)

    const openBook = page.locator('button[aria-label^="فتح كتاب"]').first()
    await expect(openBook).toBeVisible()
    await openBook.click()

    // The preview sheet is a dialog offering the detail actions.
    const sheet = page.locator('[role="dialog"]')
    await expect(sheet).toBeVisible()
    await expect(sheet.getByRole('button', { name: 'إضافة إلى مجموعة' })).toBeVisible()
  })

  test('book detail page shows a reviews section', async ({ page, request }) => {
    await signIn(page, request)
    await page.goto(`/book/${bookId}`)
    await expect(page.getByText('شاركنا رأيك').first()).toBeVisible()
  })

  test('review form is visible for authenticated user', async ({ page, request }) => {
    await signIn(page, request)
    await page.goto(`/book/${bookId}`)

    const reviewForm = page.locator(REVIEW_FORM)
    await expect(reviewForm).toBeVisible()

    const textarea = reviewForm.locator('textarea')
    await expect(textarea).toBeVisible()
    await textarea.fill('This is an E2E test review for the book.')
    await expect(textarea).toHaveValue(/E2E test review/)
  })

  test('star rating is interactive in the review form', async ({ page, request }) => {
    await signIn(page, request)
    await page.goto(`/book/${bookId}`)

    // Interactive stars are the radiogroup inside the form; the read-only stars
    // rendered by existing reviews live in a role="img" instead.
    const stars = page.locator(`${REVIEW_FORM} [role="radiogroup"] button[aria-label$="نجوم"]`)
    await expect(stars).toHaveCount(5)

    await stars.nth(3).click() // 4th star

    // The radiogroup label reflects the chosen value.
    await expect(page.locator(`${REVIEW_FORM} [role="radiogroup"]`)).toHaveAttribute(
      'aria-label',
      /4/,
    )
  })

  test('review form blocks submit until rating and min length are met', async ({ page, request }) => {
    await signIn(page, request)
    await page.goto(`/book/${bookId}`)

    const reviewForm = page.locator(REVIEW_FORM)
    const textarea = reviewForm.locator('textarea')
    // Too short (below the 10-char minimum) and no rating yet.
    await textarea.fill('short')
    await reviewForm.getByRole('button', { name: 'إرسال' }).click()
    await expect(reviewForm.getByText(/10/)).toBeVisible()

    // Rating supplied but still too short.
    await reviewForm.locator('[role="radiogroup"] button[aria-label$="نجوم"]').nth(4).click()
    await reviewForm.getByRole('button', { name: 'إرسال' }).click()
    // The text is kept so the user does not lose their input.
    await expect(textarea).toHaveValue('short')
  })

  test('collection modal opens from book detail', async ({ page, request }) => {
    await signIn(page, request)
    await page.goto(`/book/${bookId}`)

    const collectionBtn = page
      .getByRole('button', { name: 'إضافة إلى مجموعة' })
      .first()
    await expect(collectionBtn).toBeVisible()
    await collectionBtn.click()

    await expect(page.locator('[role="dialog"][aria-modal="true"]').first()).toBeVisible()
  })

  test('can create new collection from modal', async ({ page, request }) => {
    await signIn(page, request)
    await page.goto(`/book/${bookId}`)

    await page.getByRole('button', { name: 'إضافة إلى مجموعة' }).first().click()
    const modal = page.locator('[role="dialog"][aria-modal="true"]').first()
    await expect(modal).toBeVisible()

    // The modal creates-and-adds in one submit, so there is no separate
    // "new collection" toggle: type a name and submit.
    const newCollectionInput = modal.locator('input[aria-label="اسم المجموعة الجديدة"]')
    await expect(newCollectionInput).toBeVisible()
    const name = `E2E Test Collection ${Date.now()}`
    await newCollectionInput.fill(name)

    const submit = modal.getByRole('button', { name: 'إنشاء وإضافة' })
    await expect(submit).toBeEnabled()
    await submit.click()

    // The modal lists the new collection from its own state as soon as the
    // create call returns 201, so this asserts the optimistic update, NOT that
    // the write is readable back. Server-side persistence is asserted
    // separately in the fixme'd test below (P5-01) because it currently fails.
    await expect(modal.getByText(name, { exact: false })).toBeVisible()
  })

  // P5-01 — backend defect found by this suite on 2026-09-27. Fix in Phase 5
  // (library surface) and flip this to a normal test.
  //
  //   GET  /api/v1/users/me/collections              -> 500
  //   POST /api/v1/users/me/collections/{id}/books    -> 500
  //
  // Root cause: infrastructure/adapters/sqlalchemy_library_repo.py:get_collections
  // does `select(CollectionModel, coalesce(...)...)` and then reads `row.id`.
  // On SQLAlchemy 2.x a multi-element select has no flat `row.<attr>` fallback,
  // so the comprehension raises `KeyError: 'id'` and the router 500s. The
  // optimistic-UI test above cannot catch this because the modal renders the
  // new collection from local state once the create returns 201.
  test.fixme('P5-01: collection list/add must persist server-side, not only optimistically', async ({
    request,
  }) => {
    const tokens = await loginUser(request, {
      email: process.env.E2E_EMAIL || 'test-user@example.com',
      password: process.env.E2E_PASSWORD || 'TestPassword123!',
    })
    const created = await request.post(`${API_BASE}/users/me/collections`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      data: { name: `P5-01 ${Date.now()}` },
    })
    expect(created.status(), 'collection create must succeed').toBe(201)

    const listed = await request.get(`${API_BASE}/users/me/collections`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })
    expect(listed.status(), 'collection list must return 200').toBe(200)
    const body = await listed.json()
    const names: string[] = (body.results ?? body).map((c: { name: string }) => c.name)
    expect(names.some((n) => n.startsWith('P5-01')), 'created collection must be readable back').toBe(
      true,
    )
  })

  test('URL round-trips preserve search state', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page, '?q=' + encodeURIComponent(hit) + '&sort=rating&cats=1')

    await page.reload()

    await expect(page).toHaveURL(/[?&]q=/)
    await expect(page).toHaveURL(/[?&]sort=rating/)
    await expect(page).toHaveURL(/[?&]cats=1/)
  })

  test('back control from results returns to the explorer landing', async ({ page, request }) => {
    await signIn(page, request)
    await gotoExplore(page, '?q=' + encodeURIComponent(hit))

    // Scoped to the explorer's own "back to browsing" control so this cannot
    // latch onto the global "back to top" floating button.
    await page.locator(BACK_TO_BROWSE).click()

    await expect(page).not.toHaveURL(/[?&]q=/)
    await expect(page.locator(SEARCH_INPUT)).toBeVisible()
  })
})
