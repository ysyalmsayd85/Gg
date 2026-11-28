import { test, expect, type Page } from '@playwright/test'
import { loginUser, injectAuthState, gotoAuthenticated, boundingBoxInViewport, API_BASE, type AuthTokens } from './helpers'

/**
 * Phase 4 — Reader Experience, functional E2E against the *live local stack*
 * (frontend :3000 → backend :8000 → PostgreSQL/Redis). Nothing is stubbed
 * here: content, bookmarks, notes, highlights and reports are real requests to
 * the local backend, so a green run is evidence the surface is actually wired.
 *
 * Seed data (disposable, local only): see docs/perf-phase-04-reader-report.md.
 * Book 1  "Phase4 Reader Book"  — 24 paragraphs, 3 chapters, 3 pages.
 * Book 14 "Phase4 Short Book"   — 3 paragraphs, 1 page (no-windowing path).
 */

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

const READER_BOOK_ID = 1
// The no-windowing fixture. This was id 2, which the Phase 5 download fixture
// also claims — the Phase 5 seed overwrites book 2's title/content, so a reader
// run against a freshly seeded database could never match "Phase4 Short Book"
// here. Parked on id 14 and seeded as such by tests/e2e/seed/phase5-seed.mjs.
const SHORT_BOOK_ID = 14

// Reader aria-labels resolved from lib/i18n/ar.json (the suite runs ar-SA).
const CONTENT_AREA = 'منطقة المحتوى'
const SETTINGS = 'إعدادات القراءة'
const CONTENTS = 'الفهرس'
const NOTES = 'الملاحظات'
const BOOKMARK_LIST = 'قائمة الإشارات المرجعية'
const TRANSLATE_PARAGRAPH = 'ترجمة الفقرة'
const HIGHLIGHT_ACTION = 'تظليل'
const NOTE_ACTION = 'ملاحظة'
const TRANSLATE_ACTION = 'ترجمة'
const ACTIONS_TOOLBAR = 'إجراءات'
const TRANSLATION_PANEL = 'الترجمة'
const LISTEN_ACTION = 'استمع'
const SHARE_ACTION = 'مشاركة'
const SAVE = 'حفظ'
const ADD_BOOKMARK = 'إضافة إشارة مرجعية'
const REMOVE_BOOKMARK = 'إزالة الإشارة المرجعية'
const REPORT_CONTENT = 'الإبلاغ عن محتوى'

/**
 * Each test signs in with a *fresh* session: the backend rotates the refresh
 * token on every use and revokes the older-generation session, so one captured
 * token pair cannot survive a second page load. A shared `beforeAll` token
 * silently 401s every test after the first browser-side refresh.
 */
let tokens: AuthTokens

test.beforeEach(async ({ page, request }) => {
  tokens = await loginUser(request, {
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  })
  await injectAuthState(page, tokens, { email: TEST_EMAIL })
})

/**
 * Reveal the immersive chrome. The toolbar auto-hides by setting
 * `aria-hidden="true"`, which removes it from the accessibility tree, so a
 * `getByRole` query cannot see it until it is shown again. The reading surface
 * owns the documented toggle (Enter/Space, or a tap), so drive that rather than
 * poking at classes — and only while the chrome is hidden, because the toggle
 * is a toggle.
 */
async function revealChrome(page: Page): Promise<void> {
  const surface = page.getByRole('region', { name: CONTENT_AREA })
  const probe = page.getByRole('button', { name: CONTENTS })
  for (let attempt = 0; attempt < 4; attempt++) {
    if ((await probe.count()) > 0) return
    await surface.focus()
    await page.keyboard.press('Enter')
    await page.waitForTimeout(250)
  }
  await expect(probe, 'the reading chrome could not be revealed').toBeVisible()
}

/**
 * The bookmark toggle's accessible name *is* its state ("add" vs "remove"), and
 * the local database keeps bookmarks between runs — so a test that assumes
 * "unbookmarked" fails depending on what ran before it. These helpers put the
 * toggle into a known state first.
 */
async function ensureBookmarked(page: Page): Promise<void> {
  const remove = page.getByRole('button', { name: REMOVE_BOOKMARK })
  if ((await remove.count()) > 0) return
  await page.getByRole('button', { name: ADD_BOOKMARK }).click()
  await expect(page.getByRole('button', { name: REMOVE_BOOKMARK })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
}

async function ensureUnbookmarked(page: Page): Promise<void> {
  const remove = page.getByRole('button', { name: REMOVE_BOOKMARK })
  if ((await remove.count()) === 0) return
  await remove.click()
  await expect(page.getByRole('button', { name: ADD_BOOKMARK })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
}

/** Sign in and land on the reader with its reading surface mounted. */
async function openReader(page: Page, bookId = READER_BOOK_ID): Promise<void> {
  await gotoAuthenticated(page, `/reader?bookId=${bookId}`)
  await expect(page.getByRole('region', { name: CONTENT_AREA })).toBeVisible({ timeout: 30_000 })
}

/**
 * Select `charCount` characters of a rendered paragraph, starting at its first
 * text node. The reader renders each paragraph as a run of word `<span>`s, so
 * the range has to be built over text nodes (via a TreeWalker) rather than by
 * indexing child elements. A large count selects the whole paragraph.
 */
async function selectParagraphText(page: Page, paragraphIndex: number, charCount: number) {
  const selected = await page.evaluate(
    ({ idx, count }) => {
      const target = document.querySelector(`[data-paragraph-index="${idx}"]`)
      if (!target) throw new Error(`paragraph ${idx} is not rendered`)
      const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT)
      const nodes: Text[] = []
      let collected = 0
      while (walker.nextNode() && collected < count) {
        const node = walker.currentNode as Text
        nodes.push(node)
        collected += node.data.length
      }
      if (nodes.length === 0) throw new Error(`paragraph ${idx} has no text nodes`)
      const last = nodes[nodes.length - 1]
      const beforeLast = collected - last.data.length
      const range = document.createRange()
      range.setStart(nodes[0], 0)
      range.setEnd(last, Math.min(count - beforeLast, last.data.length))
      const sel = window.getSelection()!
      sel.removeAllRanges()
      sel.addRange(range)
      return range.toString().length
    },
    { idx: paragraphIndex, count: charCount },
  )
  expect(selected, 'the helper must build a non-empty selection').toBeGreaterThan(0)
}

test.describe('Reader — auth gate and content load', () => {
  test('reader redirects to auth when not authenticated', async ({ page }) => {
    // Drop the session the shared beforeEach injected: this test is about the
    // gate, so it has to start signed out.
    await page.context().clearCookies()
    await page.goto('/auth')
    await page.evaluate(() => {
      localStorage.clear()
      sessionStorage.clear()
    })
    await page.goto('/reader')
    await expect(page).toHaveURL(/\/auth(\/|$)/, { timeout: 15_000 })
  })

  test('reader renders the seeded book from the backend', async ({ page }) => {
    await openReader(page)
    await expect(page.locator('article h1')).toHaveText('Phase4 Reader Book')
    await expect(page.locator('article p[data-paragraph-index]')).toHaveCount(24)
    // First paragraph came from GET /books/1/content, not a fixture.
    await expect(page.locator('[data-paragraph-index="0"]')).toContainText('الفقرة 0')
  })

  test('content is served ready by the local backend', async ({ request }) => {
    const res = await request.get(`${API_BASE}/books/${READER_BOOK_ID}/content`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })
    expect(res.ok()).toBe(true)
    const body = await res.json()
    expect(body.status).toBe('ready')
    expect(body.total_paragraphs).toBe(24)
    expect(body.chapters).toHaveLength(3)
  })

  test('an unknown bookId surfaces the reader error state, not a blank surface', async ({ page }) => {
    await gotoAuthenticated(page, '/reader?bookId=999999')
    await expect(page.getByRole('region', { name: CONTENT_AREA })).toHaveCount(0)
    await expect(page.locator('body')).toContainText(/تعذر تحميل الكتاب|فشل في تحميل|غير موجود|error/i, { timeout: 20_000 })
  })

  test('a single-page book renders without windowing', async ({ page }) => {
    await openReader(page, SHORT_BOOK_ID)
    await expect(page.locator('article h1')).toHaveText('Phase4 Short Book')
    await expect(page.locator('article p[data-paragraph-index]')).toHaveCount(3)
  })
})

test.describe('Reader — toolbar controls (audit §5.2, 8 controls)', () => {
  test.beforeEach(async ({ page }) => {
    await openReader(page)
  })

  test('exposes the back, contents, notes, bookmark, bookmark-list, translate and settings controls', async ({ page }) => {
    await revealChrome(page) // reveal the auto-hiding chrome
    for (const name of [CONTENTS, NOTES, BOOKMARK_LIST, TRANSLATE_PARAGRAPH, SETTINGS]) {
      await expect(page.getByRole('button', { name })).toBeVisible()
    }
    // The bookmark control is one button whose accessible name encodes its
    // state, so assert whichever of the two labels it currently carries.
    await expect(
      page.getByRole('button', { name: ADD_BOOKMARK }).or(page.getByRole('button', { name: REMOVE_BOOKMARK })),
    ).toBeVisible()
  })

  test('page indicator shows the current page of the total', async ({ page }) => {
    await revealChrome(page)
    await expect(page.getByText(/صفحة 1 من/)).toBeVisible()
  })

  test('contents opens the TOC drawer and lists the seeded chapters', async ({ page }) => {
    await revealChrome(page)
    await page.getByRole('button', { name: CONTENTS }).click()
    const drawer = page.getByRole('dialog')
    await expect(drawer).toBeVisible()
    for (const chapter of ['الفصل الأول', 'الفصل الثاني', 'الفصل الثالث']) {
      await expect(drawer.getByRole('button', { name: new RegExp(chapter) })).toBeVisible()
    }
  })

  test('selecting a chapter from the TOC jumps to its paragraph and closes the drawer', async ({ page }) => {
    await revealChrome(page)
    await page.getByRole('button', { name: CONTENTS }).click()
    const drawer = page.getByRole('dialog')
    await drawer.getByRole('button', { name: /الفصل الثالث/ }).click()

    await expect(drawer).toHaveCount(0)
    // Chapter 3 starts at paragraph 16, so the header now names it.
    await expect(page.locator('article header p').filter({ hasText: 'الفصل' })).toContainText(
      'الفصل الثالث',
      { timeout: 10_000 },
    )
  })

  test('notes drawer opens from the toolbar', async ({ page }) => {
    await revealChrome(page)
    await page.getByRole('button', { name: NOTES }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('bookmark toggle adds then removes a bookmark for the current page', async ({ page, request }) => {
    await revealChrome(page)
    await ensureUnbookmarked(page)
    const toggle = page.getByRole('button', { name: ADD_BOOKMARK })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')

    await toggle.click()
    await expect(page.getByRole('button', { name: REMOVE_BOOKMARK })).toHaveAttribute('aria-pressed', 'true')

    // The write must be real: read it back from the backend. The toggle is
    // optimistic, so `aria-pressed` flips before the POST resolves — poll the
    // backend instead of reading once, otherwise this races the write.
    await expect
      .poll(
        async () => {
          const res = await request.get(`${API_BASE}/books/${READER_BOOK_ID}/bookmarks`, {
            headers: { Authorization: `Bearer ${tokens.access_token}` },
          })
          if (!res.ok()) return -1
          const body = await res.json()
          const bookmarks = body.bookmarks ?? body
          return Array.isArray(bookmarks) ? bookmarks.length : body.total
        },
        { timeout: 15_000, message: 'the bookmark never reached the backend' },
      )
      .toBeGreaterThan(0)

    await page.getByRole('button', { name: REMOVE_BOOKMARK }).click()
    await expect(page.getByRole('button', { name: ADD_BOOKMARK })).toHaveAttribute('aria-pressed', 'false')
  })

  test('bookmark list opens and shows the bookmark that was just added', async ({ page }) => {
    await revealChrome(page)
    await ensureBookmarked(page)

    await page.getByRole('button', { name: BOOKMARK_LIST }).click()
    const drawer = page.getByRole('dialog')
    await expect(drawer).toBeVisible()
    await expect(drawer.getByText(/صفحة 1/)).toBeVisible()
  })

  test('translate-paragraph opens the paragraph translation sheet', async ({ page }) => {
    await revealChrome(page)
    await page.getByRole('button', { name: TRANSLATE_PARAGRAPH }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()
    // Source quote block is present; the translation itself may fail offline,
    // which is the error+Retry branch covered in the report.
    await expect(sheet).toContainText(/الفقرة|تعذّر/, { timeout: 20_000 })
  })
})

test.describe('Reader — settings persistence (audit §5.3)', () => {
  test('theme presets, sliders and translation target are reachable and persist to localStorage', async ({ page }) => {
    await openReader(page)
    await revealChrome(page)
    await page.getByRole('button', { name: SETTINGS }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()

    // 4 theme presets, each exposing aria-pressed.
    const presets = sheet.locator('button[aria-pressed]')
    await expect(presets.first()).toBeVisible()

    // Font-size and brightness sliders.
    await expect(sheet.getByRole('slider').first()).toBeVisible()
    await expect(sheet.getByRole('slider').nth(1)).toBeVisible()

    // Translation target select.
    await expect(sheet.locator('select').first()).toBeVisible()

    // Pick the night theme and assert it reached bayan_reader_settings.
    const night = sheet.getByRole('button', { name: 'ليل' })
    if (await night.count()) {
      await night.click()
      await expect(night).toHaveAttribute('aria-pressed', 'true')
    }
    const stored = await page.evaluate(() => localStorage.getItem('bayan_reader_settings'))
    expect(stored).not.toBeNull()
    expect(JSON.parse(stored ?? '{}')).toHaveProperty('theme')
  })

  test('a theme chosen in the UI survives a reload', async ({ page }) => {
    // Drive the real user path (pick the preset) rather than writing
    // localStorage behind the app's back: the store rewrites the key on mount,
    // so a hand-injected value is not evidence of anything.
    await openReader(page)
    await revealChrome(page)
    await page.getByRole('button', { name: SETTINGS }).click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()
    const night = sheet.getByRole('button', { name: 'ليل' })
    await night.click()
    await expect(night).toHaveAttribute('aria-pressed', 'true')
    await expect
      .poll(async () =>
        page.evaluate(() => JSON.parse(localStorage.getItem('bayan_reader_settings') ?? '{}').theme),
      )
      .toBe('night')

    await page.reload()
    await expect(page.getByRole('region', { name: CONTENT_AREA })).toBeVisible({ timeout: 30_000 })

    // Reopening settings must show night as the active preset.
    await revealChrome(page)
    await page.getByRole('button', { name: SETTINGS }).click()
    await expect(page.getByRole('dialog').getByRole('button', { name: 'ليل' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})

test.describe('Reader — selection actions (audit §5.4)', () => {
  test('a mouse selection over a paragraph opens the five labelled actions', async ({ page }) => {
    await openReader(page)
    await selectParagraphText(page, 1, 24)
    await page.locator('[data-paragraph-index="1"]').dispatchEvent('mouseup')

    const toolbar = page.getByRole('toolbar', { name: ACTIONS_TOOLBAR })
    await expect(toolbar).toBeVisible()
    for (const name of [HIGHLIGHT_ACTION, NOTE_ACTION, TRANSLATE_ACTION, LISTEN_ACTION, SHARE_ACTION]) {
      await expect(toolbar.getByRole('button', { name })).toBeVisible()
    }
  })

  test('D7: a keyboard-built selection reaches the same five actions', async ({ page }) => {
    await openReader(page)
    const region = page.getByRole('region', { name: CONTENT_AREA })
    await region.focus()

    // Shift+Arrow builds a selection and fires no mouseup/touchend at all.
    await selectParagraphText(page, 1, 24)
    await expect(page.getByRole('toolbar', { name: ACTIONS_TOOLBAR })).toHaveCount(0)

    await region.press('Shift+ArrowDown')

    const toolbar = page.getByRole('toolbar', { name: ACTIONS_TOOLBAR })
    await expect(toolbar).toBeVisible()
    for (const name of [HIGHLIGHT_ACTION, NOTE_ACTION, TRANSLATE_ACTION, LISTEN_ACTION, SHARE_ACTION]) {
      await expect(toolbar.getByRole('button', { name })).toBeVisible()
    }
  })

  test('D7: the actions are navigable and activatable from the keyboard alone', async ({ page }) => {
    await openReader(page)
    const region = page.getByRole('region', { name: CONTENT_AREA })
    await region.focus()
    await selectParagraphText(page, 1, 24)
    await region.press('Shift+ArrowDown')

    const toolbar = page.getByRole('toolbar', { name: ACTIONS_TOOLBAR })
    await expect(toolbar).toBeVisible()
    await toolbar.getByRole('button', { name: HIGHLIGHT_ACTION }).focus()

    // RTL mirroring: in an RTL toolbar ArrowLeft is "forward" (next action) and
    // ArrowRight is "backward" (previous), with wrap-around at both ends. Walk
    // the whole ring in both directions so a non-mirrored toolbar fails.
    const focused = (name: string) => expect(toolbar.getByRole('button', { name })).toBeFocused()

    await page.keyboard.press('ArrowLeft')
    await focused(NOTE_ACTION)
    await page.keyboard.press('ArrowLeft')
    await focused(TRANSLATE_ACTION)
    await page.keyboard.press('ArrowLeft')
    await focused(LISTEN_ACTION)
    await page.keyboard.press('ArrowLeft')
    await focused(SHARE_ACTION)
    // Forward from the last action wraps to the first.
    await page.keyboard.press('ArrowLeft')
    await focused(HIGHLIGHT_ACTION)
    // Backward from the first action wraps to the last.
    await page.keyboard.press('ArrowRight')
    await focused(SHARE_ACTION)
    await page.keyboard.press('ArrowRight')
    await focused(LISTEN_ACTION)

    // Activate Note from the keyboard alone; it opens the composer.
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await focused(NOTE_ACTION)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('D7: Escape dismisses the keyboard-opened selection actions', async ({ page }) => {
    await openReader(page)
    const region = page.getByRole('region', { name: CONTENT_AREA })
    await region.focus()
    await selectParagraphText(page, 1, 24)
    await region.press('Shift+ArrowDown')
    await expect(page.getByRole('toolbar', { name: ACTIONS_TOOLBAR })).toBeVisible()

    await region.press('Escape')
    await expect(page.getByRole('toolbar', { name: ACTIONS_TOOLBAR })).toHaveCount(0)
  })

  test('D11: a one-word drag opens the actions instead of the translation popup', async ({ page }) => {
    await openReader(page)
    const word = page.locator('[data-paragraph-index="1"] [data-word-index]').first()
    // The reader restores the saved reading position, so paragraph 1 is often
    // thousands of pixels ABOVE the viewport. boundingBox() still reports those
    // off-screen coordinates and page.mouse then clicks at a negative y, which
    // dispatches nothing at all. Scroll the word in first and re-read the box
    // afterwards, since scrolling moves it.
    const box = await boundingBoxInViewport(word)

    // Press and release well apart: a drag, not a tap.
    await page.mouse.move(box.x + 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 8 })
    await page.mouse.up()

    await expect(page.getByRole('toolbar', { name: ACTIONS_TOOLBAR })).toBeVisible()
    await expect(page.getByRole('tooltip', { name: TRANSLATION_PANEL })).toHaveCount(0)
  })

  test('D11: a tap on one word opens the translation popup', async ({ page }) => {
    await openReader(page)
    const word = page.locator('[data-paragraph-index="1"] [data-word-index]').nth(2)
    const box = await boundingBoxInViewport(word)
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)

    const popup = page.getByRole('tooltip', { name: TRANSLATION_PANEL })
    await expect(popup).toBeVisible()
    await expect(page.getByRole('toolbar', { name: ACTIONS_TOOLBAR })).toHaveCount(0)
  })

  test('the Note action opens a composer that saves a note to the backend', async ({ page, request }) => {
    await openReader(page)
    const region = page.getByRole('region', { name: CONTENT_AREA })
    await region.focus()
    await selectParagraphText(page, 2, 24)
    await region.press('Shift+ArrowDown')
    await page.getByRole('toolbar', { name: ACTIONS_TOOLBAR }).getByRole('button', { name: NOTE_ACTION }).click()

    const composer = page.getByRole('dialog')
    await expect(composer).toBeVisible()
    const textarea = composer.locator('textarea')
    await expect(textarea).toBeVisible()
    await textarea.fill('ملاحظة من اختبار المرحلة الرابعة')
    await composer.getByRole('button', { name: SAVE }).click()

    // Read the note back from the backend rather than trusting the UI.
    const res = await request.get(`${API_BASE}/books/${READER_BOOK_ID}/notes`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })
    expect(res.ok()).toBe(true)
    const body = await res.json()
    const notes = body.notes ?? body
    const found = (Array.isArray(notes) ? notes : []).some(
      (n: { note?: string }) => n.note === 'ملاحظة من اختبار المرحلة الرابعة',
    )
    expect(found).toBe(true)
  })
})

test.describe('Reader — content report (audit §5.7)', () => {
  test('the reader report link opens a dialog with reason + description and reports a real submission', async ({ page, request }) => {
    await openReader(page)
    await page.getByRole('button', { name: REPORT_CONTENT }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    // role=dialog + aria-modal + focus trap
    await expect(dialog).toHaveAttribute('aria-modal', 'true')

    const reason = dialog.locator('select').first()
    const description = dialog.locator('textarea').first()
    await expect(reason).toBeVisible()
    await expect(description).toBeVisible()
    // maxLength 1000
    await expect(description).toHaveAttribute('maxlength', '1000')

    const submit = dialog.getByRole('button', { name: 'إرسال البلاغ' })
    await expect(submit).toBeDisabled()

    await reason.selectOption({ index: 1 })
    await description.fill('إبلاغ اختبار المرحلة الرابعة')
    await expect(submit).toBeEnabled()
    await submit.click()

    // Success screen with a Report ID.
    await expect(dialog).toContainText(/رقم البلاغ|Report ID/, { timeout: 20_000 })

    const res = await request.get(`${API_BASE}/reports`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })
    expect(res.ok()).toBe(true)
  })

  test('Escape closes the report dialog', async ({ page }) => {
    await openReader(page)
    await page.getByRole('button', { name: REPORT_CONTENT }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})

test.describe('Reader — offline degrade', () => {
  test('going offline shows the reader offline notice instead of failing', async ({ page, context }) => {
    await openReader(page)
    await context.setOffline(true)
    await page.waitForTimeout(1500)
    await expect(page.getByRole('status')).toContainText(/غير متصل|offline/i)
    // The already-rendered content is still readable.
    await expect(page.locator('article p[data-paragraph-index]').first()).toBeVisible()
    await context.setOffline(false)
  })
})
