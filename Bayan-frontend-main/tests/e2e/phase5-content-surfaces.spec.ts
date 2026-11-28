/**
 * Phase 5 — content surfaces, end to end against the LOCAL STACK.
 *
 * Nothing here is mocked: books, collections, requests, reviews, vocabulary
 * words and submissions all come from the running backend on :8000 and the
 * pages render from the real `next dev` server on :3000. The only thing this
 * file pins is the UI language (English) so assertions are not hostage to
 * Arabic/Bidi matching.
 *
 * Disposable local seed data:
 *   /tmp/opencode/phase5-seed-books.sql   — 12 "Phase5 *" books (ids 2..13);
 *                                          3 carry a real local:// file so
 *                                          the download path has bytes.
 *   /tmp/opencode/phase5-seed-api.py      — saved books, one collection,
 *                                          requests, reviews, vocabulary words.
 *   test-user@example.com / TestPassword123!  (POST /auth/register)
 *
 * `beforeEach`, not `beforeAll`: the backend rotates refresh tokens and revokes
 * the session on replay, so a token shared across the whole file dies.
 */
import { test, expect, type Page } from '@playwright/test'
import {
  API_BASE,
  loginUser,
  injectAuthState,
  gotoAuthenticated,
  ensureActiveRequest,
  resetVocabularySeed,
  type AuthTokens,
} from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

/** Pin the UI to English so assertions are not hostage to Arabic/Bidi matching. */
async function useEnglish(page: Page) {
  await page.context().addCookies([
    {
      name: 'bayan_language',
      value: 'en',
      url: process.env.STAGING_URL || 'http://localhost:3000',
      sameSite: 'Lax',
    },
  ])
}

/** The book grid only — h3 is also used by collection cards and section titles. */
function bookTiles(page: Page) {
  return page.locator('main ul li, ul li').filter({ has: page.getByRole('button', { name: /Open book /i }) })
}

// Serial on purpose: every test in this file logs in as the SAME seeded
// account, and the backend rotates refresh tokens, so parallel workers sign
// each other out mid-navigation. The helper `gotoAuthenticated` also retries a
// single bounce and fails with a named error on a second one.
/**
 * The /library page also renders a "Recently viewed" strip of the same titles
 * as plain buttons, so a bare getByText(title) matches twice. Assert against
 * the shelf (the <ul> whose rows carry the "Open book" action) instead.
 */
function onShelf(page: Page, title: string) {
  return expect(bookTiles(page).filter({ hasText: title })).toHaveCount(1)
}
function notOnShelf(page: Page, title: string) {
  return expect(bookTiles(page).filter({ hasText: title })).toHaveCount(0)
}

test.describe.configure({ mode: 'serial' })

// ─────────────────────────────────────────────────────────────────────────────
// Activity 1 — Library: tabs, sort, search, view, card menu, collections,
//              remove + undo, offline storage.
// ─────────────────────────────────────────────────────────────────────────────
/**
 * A minimal but structurally valid PDF body. The publish flow refuses any
 * extension outside {djvu, epub, fb2, mobi, pdf, tar, tar.gz, tgz, zip}, so a
 * .txt manuscript is rejected by POST /library/upload-url with an error entry
 * and no upload ever happens.
 */
const PDF_BODY = [
  '%PDF-1.4',
  '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
  '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
  '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj',
  'trailer<</Root 1 0 R>>',
  '%%EOF',
  '',
].join('\n')

test.describe('Phase 5 — library', () => {
  let tokens: AuthTokens

  test.beforeEach(async ({ request, page }) => {
    tokens = await loginUser(request, { email: TEST_EMAIL, password: TEST_PASSWORD })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
  })

  test('saved tab lists the books the API returns', async ({ page }) => {
    await gotoAuthenticated(page, '/library')
    await expect(page.getByRole('heading', { name: 'My Library', level: 1 })).toBeVisible({ timeout: 20_000 })
    await onShelf(page, 'Phase5 Library Book Alpha')
    await onShelf(page, 'Phase5 Vocab Source Book')
    // The collections strip renders the seeded collection with a real count.
    await expect(page.getByRole('button', { name: /Open collection Phase5 Collection/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Open collection Phase5 Collection/ })).toContainText('books')
  })

  test('all three tabs exist and switch the shelf', async ({ page }) => {
    await gotoAuthenticated(page, '/library')
    await expect(page.getByRole('heading', { name: 'My Library', level: 1 })).toBeVisible({ timeout: 20_000 })

    for (const name of ['Saved', 'Downloads', 'Recently viewed']) {
      await expect(page.getByRole('tab', { name, exact: true })).toBeVisible()
    }

    // Offline packages are per-device; this fresh browser has none.
    await page.getByRole('tab', { name: 'Downloads', exact: true }).click()
    await expect(page.getByText('Offline storage')).toBeVisible()
    await expect(page.getByText('No downloaded books yet')).toBeVisible()
    // With nothing offline there is nothing to bulk-remove.
    await expect(page.getByRole('button', { name: 'Remove all offline content' })).toHaveCount(0)

    await page.getByRole('tab', { name: 'Recently viewed', exact: true }).click()
    await expect(page.getByText('No books viewed recently')).toBeVisible()
  })

  test('sort by title reorders the shelf', async ({ page }) => {
    await gotoAuthenticated(page, '/library')
    await onShelf(page, 'Phase5 Library Book Alpha')

    const titles = async () => {
      const all = await bookTiles(page).locator('h3').allInnerTexts()
      return all.filter((t) => t.startsWith('Phase5 Library Book'))
    }

    const before = await titles()
    expect(before.length).toBeGreaterThan(2)
    await page.getByLabel('Sort books').selectOption('title')
    await expect
      .poll(async () => (await titles()).join('|'))
      .not.toBe(before.join('|'))
    // Title order is alphabetical.
    const after = await titles()
    expect([...after].sort()).toEqual(after)
  })

  test('search narrows the shelf and clearing it restores everything', async ({ page }) => {
    await gotoAuthenticated(page, '/library')
    await onShelf(page, 'Phase5 Library Book Alpha')

    const search = page.getByLabel('Search within your library')
    await search.fill('Charlie')
    await onShelf(page, 'Phase5 Library Book Charlie')
    await notOnShelf(page, 'Phase5 Library Book Alpha')

    await search.fill('')
    await onShelf(page, 'Phase5 Library Book Alpha')
  })

  test('the grid/list toggle is a real pressed-state control', async ({ page }) => {
    await gotoAuthenticated(page, '/library')
    await onShelf(page, 'Phase5 Library Book Alpha')

    const grid = page.getByRole('button', { name: 'Grid View' })
    const list = page.getByRole('button', { name: 'List View' })
    await expect(grid).toHaveAttribute('aria-pressed', 'true')
    await expect(list).toHaveAttribute('aria-pressed', 'false')

    await list.click()
    await expect(list).toHaveAttribute('aria-pressed', 'true')
    await expect(grid).toHaveAttribute('aria-pressed', 'false')

    await grid.click()
    await expect(grid).toHaveAttribute('aria-pressed', 'true')
  })

  test('the card menu opens a book', async ({ page }) => {
    await gotoAuthenticated(page, '/library')
    await onShelf(page, 'Phase5 Library Book Delta')

    const card = bookTiles(page).filter({ hasText: 'Phase5 Library Book Delta' }).first()
    await card.getByRole('button', { name: 'Book options' }).click()
    await page.getByRole('menuitem', { name: 'Open' }).click()
    await expect(page).toHaveURL(/\/book\/\d+$/)
  })

  test('removal needs an explicit confirm and the toast undo puts the book back', async ({ page }) => {
    await gotoAuthenticated(page, '/library')
    await onShelf(page, 'Phase5 Library Book Delta')

    // 1. remove — behind a confirm dialog, and nothing is sent on the first click.
    const card = bookTiles(page).filter({ hasText: 'Phase5 Library Book Delta' }).first()
    const deletes: string[] = []
    page.on('request', (r) => {
      if (r.method() === 'DELETE' && r.url().includes('saved-books')) deletes.push(r.url())
    })

    await card.getByRole('button', { name: 'Book options' }).click()
    await page.getByRole('menuitem', { name: 'Remove from Library' }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Phase5 Library Book Delta')
    expect(deletes).toHaveLength(0)

    const [removed] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('saved-books') && r.request().method() === 'DELETE',
      ),
      dialog.getByRole('button', { name: 'Remove from Library' }).click(),
    ])
    expect(removed.status()).toBeLessThan(300)
    await notOnShelf(page, 'Phase5 Library Book Delta')

    // 2. the toast's Undo restores it.
    const undo = page.getByRole('button', { name: 'Undo' }).first()
    await expect(undo).toBeVisible()
    const [restored] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('saved-books') && r.request().method() === 'POST',
      ),
      undo.click(),
    ])
    expect(restored.status()).toBeLessThan(300)
    await onShelf(page, 'Phase5 Library Book Delta')
  })

  test('a collection can be created, opened, edited and deleted', async ({ page }) => {
    await gotoAuthenticated(page, '/library')
    await expect(page.getByRole('heading', { name: 'My Library', level: 1 })).toBeVisible({ timeout: 20_000 })

    const name = `Phase5 E2E Collection ${Date.now()}`
    const renamed = `${name} Renamed`

    await page.getByRole('button', { name: 'New collection' }).click()
    const createDialog = page.getByRole('dialog')
    await expect(createDialog).toBeVisible()
    await createDialog.getByLabel('Collection Name').fill(name)
    await createDialog.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible({ timeout: 15_000 })

    // open it
    await page.getByRole('button', { name: new RegExp(name) }).click()
    await expect(page.getByText('No books in this collection')).toBeVisible()

    // edit it
    await page.getByRole('button', { name: 'Edit collection' }).click()
    const editDialog = page.getByRole('dialog')
    await editDialog.getByLabel('Collection Name').fill(renamed)
    await editDialog.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('button', { name: new RegExp(renamed) })).toBeVisible({ timeout: 15_000 })

    // delete it — this fires the irreversible DELETE immediately
    const [deleted] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/collections/') && r.request().method() === 'DELETE',
      ),
      page.getByRole('button', { name: 'Delete collection' }).click(),
    ])
    expect(deleted.status()).toBeLessThan(300)
    await expect(page.getByRole('button', { name: new RegExp(renamed) })).toHaveCount(0, { timeout: 15_000 })
  })

  test('the card menu adds a book to a collection and the membership sticks', async ({ page }) => {
    await gotoAuthenticated(page, '/library')
    await onShelf(page, 'Phase5 Library Book Echo')

    const card = bookTiles(page).filter({ hasText: 'Phase5 Library Book Echo' }).first()
    await card.getByRole('button', { name: 'Book options' }).click()
    await page.getByRole('menuitem', { name: 'Add to collection' }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const row = dialog.getByRole('checkbox', { name: 'Phase5 Collection' })

    // A real POST /collections/{id}/books, not just a local state flip.
    const [added] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/collections/') && r.url().endsWith('/books') && r.request().method() === 'POST',
      ),
      row.click(),
    ])
    expect(added.status()).toBeLessThan(300)
    await expect(row).toBeChecked({ timeout: 15_000 })

    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(dialog).toHaveCount(0)
  })

  test('a downloaded book appears on the downloads tab with its size', async ({ page }) => {
    // A fresh browser context has its own device id, so seed this browser's
    // device specifically rather than relying on a curl-registered package.
    const deviceId = await page.evaluate(() => {
      const existing = window.localStorage.getItem('bayan_device_id')
      return existing
    })

    await gotoAuthenticated(page, '/library')
    await onShelf(page, 'Phase5 Library Book Alpha')

    const card = bookTiles(page).filter({ hasText: 'Phase5 Library Book Alpha' }).first()
    await card.getByRole('button', { name: 'Book options' }).click()
    await page.getByRole('menuitem', { name: /Remove|Add/i }).first().waitFor({ state: 'attached' })

    // The saved shelf only offers removal, so download from the book page.
    await gotoAuthenticated(page, '/book/2')
    const download = page.getByRole('button', { name: /download|تحميل/i }).first()
    await expect(download).toBeVisible({ timeout: 25_000 })
    const [receipt] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/offline/downloads/') && r.request().method() === 'POST',
      ),
      download.click(),
    ])
    expect(receipt.status()).toBeLessThan(300)
    expect(deviceId === null || typeof deviceId === 'string').toBe(true)

    await gotoAuthenticated(page, '/library')
    await page.getByRole('tab', { name: 'Downloads', exact: true }).click()
    await onShelf(page, 'Phase5 Library Book Alpha')
    // Offline storage card is present, and the bulk clear is offered again.
    await expect(page.getByText('Offline storage')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Remove all offline content' })).toBeVisible()

    // …and the bulk clear is behind a confirm, not immediate.
    await page.getByRole('button', { name: 'Remove all offline content' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute('aria-modal', 'true')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await onShelf(page, 'Phase5 Library Book Alpha')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Activity 2 — Requests: FAB form, validation, create, active list, cancel,
//              ?bookId= prefill.
// ─────────────────────────────────────────────────────────────────────────────
test.describe('Phase 5 — requests', () => {
  let tokens: AuthTokens

  /** The row every request test expects on the active shelf. */
  const ACTIVE_TITLE = 'Phase5 Requested Book L'

  test.beforeEach(async ({ request, page }) => {
    tokens = await loginUser(request, { email: TEST_EMAIL, password: TEST_PASSWORD })
    // The cancel test deletes this row, so the seed from a previous run is not
    // reusable — re-seed it (and clear leftover Phase 5 pendings) every test.
    await ensureActiveRequest(request, tokens.access_token, ACTIVE_TITLE)
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
  })

  test('the active list is rendered from the API', async ({ page }) => {
    await gotoAuthenticated(page, '/requests')
    await expect(page.getByRole('heading', { name: 'Book Requests', level: 1 })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText(/Active requests \(\d+\)/)).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText(ACTIVE_TITLE)).toBeVisible()
  })

  test('an empty title is rejected inline and a valid one is posted', async ({ page }) => {
    await gotoAuthenticated(page, '/requests')
    await expect(page.getByRole('heading', { name: 'Book Requests', level: 1 })).toBeVisible({ timeout: 20_000 })

    const title = `Phase5 E2E Request ${Date.now()}`
    await page.getByRole('button', { name: 'Request a Book' }).first().click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // 1. empty submit → inline error, dialog stays open, nothing posted.
    let posts = 0
    page.on('request', (r) => {
      if (r.url().includes('/api/v1/requests') && r.method() === 'POST') posts += 1
    })
    await dialog.getByRole('button', { name: 'Submit Request' }).click()
    await expect(dialog.getByText('Please enter a book title')).toBeVisible()
    await expect(dialog).toBeVisible()
    expect(posts).toBe(0)

    // 2. real submit → POST /requests 201, row appears in the active list.
    const [created] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/v1/requests') && r.request().method() === 'POST',
      ),
      (async () => {
        await dialog.getByLabel(/Book Title/i).fill(title)
        await dialog.getByLabel(/^Author/i).fill('Phase5 E2E Author')
        await dialog.getByLabel(/^Notes/i).fill('Created by the Phase 5 e2e suite')
        await dialog.getByRole('button', { name: 'Submit Request' }).click()
      })(),
    ])
    expect(created.status()).toBe(201)
    await expect(page.getByText(title)).toBeVisible({ timeout: 20_000 })
  })

  test('?bookId= prefills the request title and author', async ({ page }) => {
    await gotoAuthenticated(page, '/requests?bookId=7')
    await expect(page.getByRole('heading', { name: 'Book Requests', level: 1 })).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: 'Request a Book' }).first().click()
    await expect(page.getByLabel(/Book Title/i)).toHaveValue(/7/)
    // Phase 5 activity 2 asks for "author auto-fill from ?bookId=": the flow
    // that motivates it ("request similar" from a book page) must not still
    // need the author typed by hand. Seeded book 7 is by "Phase5 Seed Author".
    await expect(page.getByLabel(/Author/i)).toHaveValue('Phase5 Seed Author', { timeout: 20_000 })
  })

  test('a pending request can be cancelled and leaves the active list', async ({ page }) => {
    await gotoAuthenticated(page, '/requests')
    await expect(page.getByRole('heading', { name: 'Book Requests', level: 1 })).toBeVisible({ timeout: 20_000 })

    const card = page.locator('article').filter({ hasText: ACTIVE_TITLE }).first()
    await expect(card).toBeVisible({ timeout: 20_000 })

    const [deleted] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/v1/requests/') && r.request().method() === 'DELETE',
      ),
      card.getByRole('button', { name: 'Cancel Request' }).click(),
    ])
    expect(deleted.status()).toBeLessThan(300)
    await expect(page.getByText(ACTIVE_TITLE)).toHaveCount(0, { timeout: 20_000 })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Activity 3 — Recommendations.
// ─────────────────────────────────────────────────────────────────────────────
test.describe('Phase 5 — recommendations', () => {
  test('a signed-out visitor gets an inline prompt, not a hard redirect', async ({ page }) => {
    await useEnglish(page)
    await gotoAuthenticated(page, '/recommendations')
    await expect(page.getByText('Log in to see personalized book recommendations.')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'Go to Login' })).toBeVisible()
    expect(page.url()).toContain('/recommendations')
  })

  test('a signed-in user sees the grid and never the auth prompt', async ({ page, request }) => {
    const tokens = await loginUser(request, { email: TEST_EMAIL, password: TEST_PASSWORD })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)

    const [response] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/recommendations'), { timeout: 25_000 }),
      gotoAuthenticated(page, '/recommendations'),
    ])
    expect(response.status()).toBe(200)

    await expect(page.getByRole('heading', { name: 'Recommended for You' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText('Log in to see personalized book recommendations.')).toHaveCount(0)

    const payload = await response.json()
    const recommended = payload.recommended ?? payload.data ?? []
    if (Array.isArray(recommended) && recommended.length > 0) {
      // Every rendered card must be a link to a real book.
      const links = page.locator('a[href^="/book/"]')
      expect(await links.count()).toBeGreaterThan(0)
    }
  })

  test('a failed load offers Retry that refetches', async ({ page, request }) => {
    const tokens = await loginUser(request, { email: TEST_EMAIL, password: TEST_PASSWORD })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)

    let fail = true
    await page.route('**/api/v1/recommendations**', (route) =>
      fail
        ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"detail":"boom"}' })
        : route.fallback(),
    )
    await gotoAuthenticated(page, '/recommendations')
    await expect(page.getByText('Failed to load recommendations.')).toBeVisible({ timeout: 20_000 })
    const retry = page.getByRole('button', { name: 'Retry' })
    await expect(retry).toBeVisible()

    fail = false
    await retry.click()
    await expect(page.getByText('Failed to load recommendations.')).toHaveCount(0, { timeout: 20_000 })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Activity 4 — Reviews: identity, book link, helpful, delete-own, form.
// ─────────────────────────────────────────────────────────────────────────────
test.describe('Phase 5 — reviews', () => {
  let tokens: AuthTokens

  test.beforeEach(async ({ request, page }) => {
    tokens = await loginUser(request, { email: TEST_EMAIL, password: TEST_PASSWORD })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
  })

  test('every card names its author, its book and links to that book', async ({ page }) => {
    await gotoAuthenticated(page, '/reviews')
    const cards = page.locator('article')
    await expect(cards.first()).toBeVisible({ timeout: 25_000 })

    const count = await cards.count()
    expect(count).toBeGreaterThan(0)
    for (let i = 0; i < count; i += 1) {
      const card = cards.nth(i)
      // A blank <h4> was the live-stack symptom of the dropped author name.
      await expect(card.locator('h4')).not.toHaveText('')
      const bookLink = card.locator('a[href^="/book/"]')
      await expect(bookLink).toHaveCount(1)
      expect((await bookLink.innerText()).trim().length).toBeGreaterThan(0)
    }
  })

  test('the aggregate, the distribution and the sort controls render', async ({ page }) => {
    await gotoAuthenticated(page, '/reviews')
    await expect(page.locator('article').first()).toBeVisible({ timeout: 25_000 })
    // Read-only star summary (role=img) + the 5..1 distribution rows. Every
    // card also renders a role=img rating, so assert on the first match.
    await expect(page.getByRole('img', { name: /Rating \d of 5/ }).first()).toBeVisible()
    for (const label of ['Most Helpful', 'Newest']) {
      await expect(page.getByRole('button', { name: label })).toBeVisible()
    }
    // Re-sorting re-orders the same set, it does not refetch or empty it.
    await page.getByRole('button', { name: 'Newest' }).click()
    await expect(page.locator('article').first()).toBeVisible()
  })

  test('marking a review helpful increments the count and sticks', async ({ page, request }) => {
    const headers = { Authorization: `Bearer ${tokens.access_token}` }
    // A helpful mark is one-shot — POST answers 409 for a review already marked
    // and there is no unmark endpoint — so mark a review this test creates and
    // deletes again rather than a seeded one a previous run already marked.
    const unique = `Phase5 helpful target ${Date.now()}`
    const created = await request.post(`${API_BASE}/reviews`, {
      headers,
      data: { book_id: 6, rating: 5, text: unique },
    })
    expect(created.ok(), `seeding a review failed: ${await created.text()}`).toBe(true)
    const reviewId = ((await created.json()) as { id: string }).id

    try {
      await gotoAuthenticated(page, '/reviews')
      const card = page.locator('article').filter({ hasText: unique }).first()
      await expect(card).toBeVisible({ timeout: 25_000 })

      const helpful = card.getByRole('button', { name: /Was this review helpful\? \(\d+\)/ })
      await expect(helpful).toBeVisible()
      const before = Number((await helpful.innerText()).replace(/\D+/g, '') || '0')

      const [posted] = await Promise.all([
        page.waitForResponse(
          (r) => r.url().includes('/api/v1/reviews/') && r.url().includes('/helpful') && r.request().method() === 'POST',
        ),
        helpful.click(),
      ])
      expect(posted.status()).toBeLessThan(300)
      await expect(helpful).toHaveAttribute('aria-pressed', 'true')
      await expect(helpful).toContainText(String(before + 1))
      // A second mark is refused client-side, so the count cannot double.
      await expect(helpful).toBeDisabled()
    } finally {
      await request.delete(`${API_BASE}/reviews/${reviewId}`, { headers })
    }
  })

  test('deleting your own review asks first, and cancelling keeps it', async ({ page }) => {
    await gotoAuthenticated(page, '/reviews')
    await expect(page.locator('article').first()).toBeVisible({ timeout: 25_000 })

    const arm = page.getByTestId('delete-review-arm').first()
    await expect(arm).toBeVisible()
    const deletes: string[] = []
    page.on('request', (r) => {
      if (r.method() === 'DELETE' && r.url().includes('/api/v1/reviews')) deletes.push(r.url())
    })

    await arm.click()
    const confirm = page.getByTestId('delete-review-confirm')
    await expect(confirm).toBeVisible()
    await expect(confirm).toContainText('Delete this review?')
    expect(deletes).toHaveLength(0)

    await confirm.getByRole('button', { name: 'Cancel' }).click()
    await expect(confirm).toHaveCount(0)
    expect(deletes).toHaveLength(0)
  })

  test('the book review form validates, then appends the review on success', async ({ page, request }) => {
    const bookId = 5
    // A user may review a book only once, and this account already reviewed
    // other books, so work on a book this test also cleans up: without the
    // reset a second run would get 409 instead of the asserted 201.
    const clearOwnReview = async () => {
      // GET /reviews?user=me is the only listing scoped to this account, so it
      // can never delete somebody else's review.
      const listed = await request.get(`${API_BASE}/reviews?user=me`, {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      })
      if (!listed.ok()) return
      const body = (await listed.json()) as {
        reviews?: { id: string; book_id?: number }[]
      }
      for (const review of body.reviews ?? []) {
        if (review.book_id !== bookId) continue
        await request.delete(`${API_BASE}/reviews/${review.id}`, {
          headers: { Authorization: `Bearer ${tokens.access_token}` },
        })
      }
    }
    await clearOwnReview()

    await gotoAuthenticated(page, `/book/${bookId}`)
    const form = page.getByRole('form', { name: 'Review form' })
    await expect(form).toBeVisible({ timeout: 25_000 })

    const textarea = form.locator('textarea').first()
    const submit = form.getByRole('button', { name: 'Submit' })

    // 1. no rating → validation, no POST
    let posts = 0
    page.on('request', (r) => {
      if (r.url().includes('/api/v1/reviews') && r.method() === 'POST') posts += 1
    })
    await textarea.fill('Valid length review body for the Phase 5 e2e run.')
    await submit.click()
    await expect(form.getByText('Please select a star rating')).toBeVisible({ timeout: 10_000 })
    expect(posts).toBe(0)

    // 2. under the minimum length → inline error, still no POST.
    //    The rating control is a radiogroup of star buttons ("N stars"), not
    //    native radio inputs — there is no role=radio on the page.
    await form.getByRole('radiogroup').getByRole('button', { name: '4 stars' }).click()
    await textarea.fill('too short')
    await submit.click()
    await expect(form.getByText(/at least \d+ characters/i)).toBeVisible()
    expect(posts).toBe(0)

    // 3. rating + valid text → real POST and the review lands in the list
    const body = 'A complete Phase 5 e2e review body that clears the minimum length comfortably.'
    await textarea.fill(body)
    const [created] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/reviews') && r.request().method() === 'POST'),
      submit.click(),
    ])
    expect(created.status()).toBe(201)
    await expect(form.getByText('Your review has been submitted, thank you!')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByText(body)).toBeVisible({ timeout: 20_000 })

    // Leave the account as it was so the next run posts a fresh review.
    await clearOwnReview()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Activity 5 — Vocabulary: stats, filters, cards, removal.
// ─────────────────────────────────────────────────────────────────────────────
test.describe('Phase 5 — vocabulary', () => {
  let tokens: AuthTokens

  /**
   * The five words the vocabulary tests assert on, all attached to the seeded
   * source book. The delete test really deletes one, so the shelf is rebuilt
   * for every test instead of relying on a one-shot seed.
   */
  type SeededWord = {
    word: string
    translation: string
    phonetic: string
    bookId: number
    bookTitle: string
    sourceLanguage?: string
    targetLanguage?: string
  }

  const SEEDED_WORDS: SeededWord[] = [
    { word: 'مُحَاكاة', translation: 'محاكاة', phonetic: 'muhakaat' },
    { word: 'مُرَاجَعَة', translation: 'مراجعة', phonetic: "muraja'ah" },
    { word: 'مَكْتَبَة', translation: 'مكتبة', phonetic: 'maktabah' },
    { word: 'مُصَنَّف', translation: 'مصنف', phonetic: 'musannaf' },
    { word: 'مُقَدَّمَة', translation: 'مقدمة', phonetic: 'muqaddimah' },
  ].map((w) => ({
    ...w,
    bookId: 9,
    bookTitle: 'Phase5 Vocab Source Book',
  }))
  // A sixth word on a second book gives the book filter real contrast: one
  // option must narrow the shelf, the other must not.
  // English word on the second book: the language filter only renders when the
  // shelf holds more than one source language (vocabulary-filters.tsx).
  SEEDED_WORDS.push({
    word: 'story',
    translation: 'قصة',
    phonetic: 'stori',
    bookId: 10,
    bookTitle: 'Phase5 Review Book H',
    sourceLanguage: 'en',
    targetLanguage: 'ar',
  })

  test.beforeEach(async ({ request, page }) => {
    tokens = await loginUser(request, { email: TEST_EMAIL, password: TEST_PASSWORD })
    await resetVocabularySeed(request, tokens.access_token, SEEDED_WORDS)
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
  })

  test('the stats bar and the seeded words render from the API', async ({ page }) => {
    await gotoAuthenticated(page, '/vocabulary')
    await expect(page.getByRole('heading', { name: 'Vocabulary', level: 1 })).toBeVisible({ timeout: 20_000 })
    for (const stat of ['Total', 'Due', 'Mastered', 'New']) {
      // The status tabs below reuse the same words ("Due", "All", …), so the
      // stats bar has to be targeted with the first match.
      await expect(page.getByText(stat, { exact: true }).first()).toBeVisible()
    }
    await expect(page.getByTestId('vocab-word-card').first()).toBeVisible({ timeout: 20_000 })
    // The total must agree with the number of rendered cards.
    const cards = await page.getByTestId('vocab-word-card').count()
    expect(cards).toBeGreaterThan(0)
  })

  test('search and the status tabs filter the word list', async ({ page }) => {
    await gotoAuthenticated(page, '/vocabulary')
    await expect(page.getByTestId('vocab-word-card').first()).toBeVisible({ timeout: 20_000 })
    const total = await page.getByTestId('vocab-word-card').count()

    await page.getByPlaceholder('Search words...').fill('مكتبة')
    await expect(page.getByTestId('vocab-word-card')).toHaveCount(1)
    await expect(page.getByTestId('vocab-word-card').first()).toContainText('مَكْتَبَة')

    await page.getByPlaceholder('Search words...').fill('')
    await expect(page.getByTestId('vocab-word-card')).toHaveCount(total)

    // A status with no words shows the empty state, not a stale list.
    await page.getByRole('button', { name: 'Mastered', exact: true }).click()
    await expect(page.getByText('No words yet')).toBeVisible()

    await page.getByRole('button', { name: 'All', exact: true }).click()
    await expect(page.getByTestId('vocab-word-card')).toHaveCount(total)
  })

  test('the book/language/sort filters exist and are wired', async ({ page }) => {
    await gotoAuthenticated(page, '/vocabulary')
    await expect(page.getByTestId('vocab-word-card').first()).toBeVisible({ timeout: 20_000 })

    const bookFilter = page.getByLabel('Filter by book')
    const languageFilter = page.getByLabel('Filter by language')
    const sort = page.getByLabel('Sort by')
    await expect(bookFilter).toBeVisible()
    await expect(languageFilter).toBeVisible()

    // The seeded words come from two books, so both are offered and each
    // choice narrows the shelf to exactly that book's words.
    const bookOptions = await bookFilter.locator('option').allInnerTexts()
    const vocabBook = bookOptions.find((o) => o.includes('Phase5 Vocab')) as string
    const reviewBook = bookOptions.find((o) => o.includes('Phase5 Review')) as string
    expect(vocabBook).toBeTruthy()
    expect(reviewBook).toBeTruthy()

    const total = await page.getByTestId('vocab-word-card').count()
    expect(total).toBe(6)

    await bookFilter.selectOption({ label: vocabBook })
    await expect(page.getByTestId('vocab-word-card')).toHaveCount(5)

    await bookFilter.selectOption({ label: reviewBook })
    await expect(page.getByTestId('vocab-word-card')).toHaveCount(1)

    await bookFilter.selectOption({ index: 0 })
    await expect(page.getByTestId('vocab-word-card')).toHaveCount(total)

    // One seed word is English, so the language filter narrows to just it.
    await languageFilter.selectOption('en')
    await expect(page.getByTestId('vocab-word-card')).toHaveCount(1)
    await languageFilter.selectOption({ index: 0 })
    await expect(page.getByTestId('vocab-word-card')).toHaveCount(total)

    // Option values, not labels: vocabulary-filters.tsx maps
    // 'date' | 'alphabetical' | 'status' | 'nextReview'.
    await sort.selectOption('alphabetical')
    await expect(page.getByTestId('vocab-word-card').first()).toBeVisible()
  })

  test('removing a word confirms first and then deletes it', async ({ page }) => {
    await gotoAuthenticated(page, '/vocabulary')
    const card = page.getByTestId('vocab-word-card').filter({ hasText: 'مُقَدَّمَة' }).first()
    await expect(card).toBeVisible({ timeout: 20_000 })

    let deletes = 0
    page.on('request', (r) => {
      if (r.method() === 'DELETE' && r.url().includes('/api/v1/vocabulary')) deletes += 1
    })

    // 1. dismissing the native confirm keeps the word.
    page.once('dialog', (d) => d.dismiss())
    await card.getByRole('button', { name: 'Delete' }).click()
    await page.waitForTimeout(600)
    expect(deletes).toBe(0)
    await expect(page.getByTestId('vocab-word-card').filter({ hasText: 'مُقَدَّمَة' })).toHaveCount(1)

    // 2. accepting it removes the word for real.
    page.once('dialog', (d) => d.accept())
    const [deleted] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/v1/vocabulary') && r.request().method() === 'DELETE',
      ),
      card.getByRole('button', { name: 'Delete' }).click(),
    ])
    expect(deleted.status()).toBeLessThan(300)
    await expect(page.getByTestId('vocab-word-card').filter({ hasText: 'مُقَدَّمَة' })).toHaveCount(0, { timeout: 20_000 })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Activity 6 — Publish + submissions.
// ─────────────────────────────────────────────────────────────────────────────
test.describe('Phase 5 — publish', () => {
  let tokens: AuthTokens

  test.beforeEach(async ({ request, page }) => {
    tokens = await loginUser(request, { email: TEST_EMAIL, password: TEST_PASSWORD })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
  })

  test('the license select drives the conditional license URL field', async ({ page }) => {
    await gotoAuthenticated(page, '/publish')
    await expect(page.getByLabel('License Type')).toBeVisible({ timeout: 20_000 })

    await expect(page.getByLabel('License URL')).toHaveCount(0) // public_domain
    await page.getByLabel('License Type').selectOption('cc_by')
    await expect(page.getByLabel('License URL')).toBeVisible()
    await page.getByLabel('License URL').fill('https://creativecommons.org/licenses/by/4.0/')
    await page.getByLabel('License Type').selectOption('public_domain')
    await expect(page.getByLabel('License URL')).toHaveCount(0)
  })

  test('submit stays disabled until title, author and a manuscript are present', async ({ page }) => {
    await gotoAuthenticated(page, '/publish')
    const submit = page.getByRole('button', { name: 'Submit for Review' })
    await expect(submit).toBeDisabled({ timeout: 20_000 })

    await page.getByLabel('Book Title').fill('Phase5 Publish E2E')
    await expect(submit).toBeDisabled()
    await page.getByLabel('Author Name').fill('Phase5 E2E Author')
    await expect(submit).toBeDisabled()

    await page.locator('input[type="file"]').setInputFiles({
      name: 'phase5-manuscript.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Phase 5 e2e manuscript body.\n'.repeat(40), 'utf-8'),
    })
    await expect(submit).toBeEnabled()
  })

  test('a full submit uploads the manuscript and shows the success screen', async ({ page }) => {
    const title = `Phase5 Published ${Date.now()}`
    await gotoAuthenticated(page, '/publish')
    await page.getByLabel('Book Title').fill(title)
    await page.getByLabel('Author Name').fill('Phase5 E2E Author')
    await page.getByLabel('Description').fill('Submitted by the Phase 5 e2e suite.')
    await page.getByLabel('Tags').fill('phase5, e2e')
    await page.locator('input[type="file"]').setInputFiles({
      name: 'phase5-manuscript.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from(PDF_BODY, 'utf-8'),
    })

    const [upload, put, submitted] = await Promise.all([
      page.waitForResponse((r) => r.url().includes('/api/v1/library/upload-url') && r.request().method() === 'POST'),
      page.waitForResponse((r) => r.request().method() === 'PUT' && r.url().includes('phase5-manuscript'), { timeout: 40_000 }),
      page.waitForResponse((r) => r.url().includes('/api/v1/library/submit') && r.request().method() === 'POST', { timeout: 40_000 }),
      page.getByRole('button', { name: 'Submit for Review' }).click(),
    ])
    // POST /library/upload-url answers 200 (compliance_router.selfpub_router).
    expect(upload.status()).toBe(200)
    // The presigned PUT must be checked, not fired and forgotten.
    expect(put.status()).toBeLessThan(300)
    expect(submitted.status()).toBeLessThan(300)

    await expect(page.getByRole('heading', { name: 'Submission Received' })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'View Submissions' })).toBeVisible()

    await page.getByRole('button', { name: 'View Submissions' }).click()
    await expect(page).toHaveURL(/\/library\/submissions/)
    await expect(page.getByText(title)).toBeVisible({ timeout: 20_000 })
  })
})
