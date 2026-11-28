/**
 * Phase 4 — Reader Experience accessibility gate (G6).
 *
 * Axe scan of every reader route/state in scope, per the master plan's G6 row
 * ("Axe a11y clean on every route/state in scope ... + per-surface axe scan").
 *
 * Each test signs in with a *fresh* session: the backend rotates the refresh
 * token on every use and revokes the session when an older-generation token is
 * replayed, so a single captured token pair can only drive one page load.
 *
 * Seed data: book 1 "Phase4 Reader Book" (24 paragraphs, 3 chapters).
 */
import { test, expect, type Page, type APIRequestContext } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import {
  loginUser,
  injectAuthState,
  gotoAuthenticated,
  boundingBoxInViewport,
  waitForAnimationsToSettle,
  summarizeAxeViolations,
} from './helpers'

const EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'
const BOOK_ID = 1

/** WCAG tags the project gates on. */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

const CONTENT_AREA = 'منطقة المحتوى'
const CONTENTS = 'الفهرس'
const NOTES = 'الملاحظات'
const BOOKMARK_LIST = 'قائمة الإشارات المرجعية'
const TRANSLATE_PARAGRAPH = 'ترجمة الفقرة'
const SETTINGS = 'إعدادات القراءة'
const REPORT_CONTENT = 'الإبلاغ عن محتوى'
const ACTIONS_TOOLBAR = 'إجراءات'

async function openReader(page: Page, request: APIRequestContext, bookId = BOOK_ID) {
  const tokens = await loginUser(request, { email: EMAIL, password: PASSWORD })
  await injectAuthState(page, tokens, { email: EMAIL })
  await gotoAuthenticated(page, `/reader?bookId=${bookId}`)
  await expect(page.getByRole('region', { name: CONTENT_AREA })).toBeVisible({ timeout: 30_000 })
  return tokens
}

/**
 * The reading chrome auto-hides by setting `aria-hidden="true"`, which drops it
 * out of the accessibility tree entirely. Reveal it through the surface's own
 * documented toggle so the scan actually covers the toolbar controls.
 */
async function revealChrome(page: Page) {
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

/** Run axe and assert a clean result, printing every violation when it is not. */
async function expectAxeClean(page: Page, label: string) {
  await waitForAnimationsToSettle(page)
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  if (results.violations.length > 0) {
    throw new Error(`axe violations on ${label}:\n  ${summarizeAxeViolations(results.violations)}`)
  }
  expect(results.violations).toEqual([])
}

/**
 * Build a live selection over a paragraph and open the five selection actions.
 * The range has to be built over text nodes: the reader renders a paragraph as a
 * run of word `<span>`s, so indexing child elements fails.
 */
async function openSelectionActions(page: Page, paragraphIndex = 1) {
  const region = page.getByRole('region', { name: CONTENT_AREA })
  await region.focus()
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
    { idx: paragraphIndex, count: 24 },
  )
  expect(selected).toBeGreaterThan(0)
  await region.press('Shift+ArrowDown')
  await expect(page.getByRole('toolbar', { name: ACTIONS_TOOLBAR })).toBeVisible()
}

test.describe('Phase 4 reader surfaces — axe', () => {
  test('reader surface passes axe', async ({ page, request }) => {
    await openReader(page, request)
    await expectAxeClean(page, `/reader?bookId=${BOOK_ID}`)
  })

  test('reader surface passes axe with the chrome revealed', async ({ page, request }) => {
    await openReader(page, request)
    await revealChrome(page)
    await expectAxeClean(page, `/reader?bookId=${BOOK_ID} (chrome visible)`)
  })

  test('selection actions toolbar passes axe when open (D7)', async ({ page, request }) => {
    await openReader(page, request)
    await openSelectionActions(page)
    await expectAxeClean(page, '/reader + selection actions')
  })

  test('settings sheet passes axe when open', async ({ page, request }) => {
    await openReader(page, request)
    await revealChrome(page)
    await page.getByRole('button', { name: SETTINGS }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectAxeClean(page, '/reader + settings sheet')
  })

  test('contents drawer passes axe when open', async ({ page, request }) => {
    await openReader(page, request)
    await revealChrome(page)
    await page.getByRole('button', { name: CONTENTS }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectAxeClean(page, '/reader + contents drawer')
  })

  test('notes drawer passes axe when open', async ({ page, request }) => {
    await openReader(page, request)
    await revealChrome(page)
    await page.getByRole('button', { name: NOTES }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectAxeClean(page, '/reader + notes drawer')
  })

  test('bookmark list drawer passes axe when open', async ({ page, request }) => {
    await openReader(page, request)
    await revealChrome(page)
    await page.getByRole('button', { name: BOOKMARK_LIST }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectAxeClean(page, '/reader + bookmark list')
  })

  test('paragraph translation sheet passes axe when open', async ({ page, request }) => {
    await openReader(page, request)
    await revealChrome(page)
    await page.getByRole('button', { name: TRANSLATE_PARAGRAPH }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectAxeClean(page, '/reader + paragraph translation sheet')
  })

  test('report dialog passes axe when open', async ({ page, request }) => {
    await openReader(page, request)
    // revealChrome before scanning, like every other surface test here. The
    // auto-hidden toolbar is kept in the DOM at opacity 0, so axe still walks
    // it and blends the page indicator's near-black text into its white
    // background, reporting a bogus 1.01:1 "color-contrast" failure on
    // .leading-tight > .font-semibold.text-sm.text-card-foreground. The real
    // pair measures ~18:1; the scan just has to see the chrome it is judging.
    await revealChrome(page)
    await page.getByRole('button', { name: REPORT_CONTENT }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await expectAxeClean(page, '/reader + report dialog')
  })

  test('word translation popup passes axe when open', async ({ page, request }) => {
    await openReader(page, request)
    const word = page.locator('[data-paragraph-index="1"] [data-word-index]').nth(2)
    // boundingBoxInViewport, not a bare boundingBox(): the reader restores the
    // account's persisted reading position asynchronously, so paragraph 1 is
    // routinely off-screen (y = -916) and the click would dispatch nothing.
    const box = await boundingBoxInViewport(word)
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    const popup = page.getByRole('tooltip')
    await expect(popup).toBeVisible()
    await expectAxeClean(page, '/reader + word translation popup')
  })

  test('offline notice state passes axe', async ({ page, request, context }) => {
    await openReader(page, request)
    await context.setOffline(true)
    await expect(page.getByRole('status')).toBeVisible({ timeout: 15_000 })
    await expectAxeClean(page, '/reader (offline)')
    await context.setOffline(false)
  })
})
