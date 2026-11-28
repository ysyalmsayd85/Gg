import { test, expect, type Page } from '@playwright/test'
import { arScannedBook, arScannedBookMeta } from '../../lib/dev-fixtures/reader-data'

// FP-4/FP-5 acceptance: the tap-to-translate → word-details flow on a mobile
// viewport. The backend is NEVER contacted: auth, book content, translation
// (POST /translate), vocabulary (GET/POST /vocabulary) and reading-progress
// are all served through route interception.
//
// Coverage:
//  - Tapping a word opens the translation popup; "Word details" opens the
//    bottom-sheet with phonetic (rendered LTR), pronunciation buttons for all
//    three accents, and the rich definitions.
//  - "Save to vocabulary" POSTs /vocabulary and flips to a saved chip with a
//    Review link; the review link lands on /vocabulary which lists the word.

const CONTENT_AREA = 'منطقة المحتوى'
const WORD = 'بِسْمِ'

const REFRESH_TOKEN = 'e2e-refresh-token'
const USER = { id: 'e2e-user', email: 'reader@e2e.test', name: 'E2E Reader', is_verified: true }

function makeAccessToken(sub: string): string {
  const enc = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  return `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc({ sub, exp: now + 24 * 3600, iat: now })}.${enc({})}`
}

const ACCESS_TOKEN = makeAccessToken('e2e-user')

// Seed the persisted refresh token + cached user BEFORE any app script runs so
// AuthInit's checkAuthState() finds a session and refreshes via the mocked
// endpoint instead of bouncing /reader to /auth.
async function authenticate(page: Page): Promise<void> {
  // The httpOnly bayan_refresh cookie is required, not optional: middleware.ts
  // gates /reader on its presence and runs on the server before any page script,
  // so writing only sessionStorage/localStorage redirects to /auth and the
  // stubbed content is never requested. Same fix as reader-render.spec.ts.
  const host = new URL(process.env.BASE_URL || 'http://localhost:3000').hostname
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

test.use({ bypassCSP: true, viewport: { width: 480, height: 720 } })

function savedWord(word: string) {
  const now = new Date().toISOString()
  return {
    id: 1,
    user_id: USER.id,
    word,
    translation: 'peace',
    source_language: 'ar',
    target_language: 'en',
    book_id: arScannedBook.book_id,
    book_title: arScannedBookMeta.title,
    sentence: 'بسم الله الرحمن الرحيم',
    paragraph_index: 0,
    page: 1,
    status: 'learning',
    difficulty: 1,
    phonetic: 'bismi',
    part_of_speech: 'noun',
    audio_urls: { slow: 'https://cdn/slow.mp3', british: 'https://cdn/br.mp3', american: 'https://cdn/am.mp3' },
    srs: { ease_factor: 2.5, interval: 0, repetitions: 0, next_review: now, last_review: now },
    created_at: now,
    updated_at: now,
    review_count: 0,
    correct_count: 0,
  }
}

async function stubEndpoints(page: Page) {
  const savedWords: unknown[] = []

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

  // The shell fetches the billing summary on mount. Unstubbed, the real backend
  // answers 401 for this spec's fabricated token; the axios interceptor treats
  // that as a dead session, clears the tokens and fires auth:logout, bouncing
  // /reader to /auth after content has already loaded. Same fix as
  // reader-render.spec.ts.
  await page.route('**/api/v1/billing/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ subscription: null, plan: 'free', history: [], items: [], total: 0 }),
    }),
  )

  await page.route('**/api/v1/roles/permissions', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ permissions: [], roles: [] }) }),
  )

  await page.route(`**/api/v1/books/${arScannedBook.book_id}/content`, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(arScannedBook) }),
  )
  await page.route(`**/api/v1/books/${arScannedBook.book_id}`, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(arScannedBookMeta) }),
  )
  await page.route(`**/api/v1/books/${arScannedBook.book_id}/bookmarks`, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ bookmarks: [], total: 0 }) }),
  )
  await page.route(`**/api/v1/books/${arScannedBook.book_id}/notes`, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ notes: [], total: 0 }) }),
  )

  await page.route('**/api/v1/users/me/reading-progress/**', (route) => {
    if (route.request().method() === 'GET') {
      return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ detail: 'no saved position' }) })
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ book_id: arScannedBook.book_id, page: 1, updated_at: new Date().toISOString() }) })
  })

  // FP-3/FP-5: enhanced translation with phonetic + all three audio accents.
  await page.route('**/api/v1/translate', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        translated_text: 'peace',
        source_language: 'ar',
        target_language: 'en',
        phonetic: 'bismi',
        part_of_speech: 'noun',
        difficulty: 1,
        root: 'ب س م',
        definitions: [{ meaning: 'greeting', context: 'formal', examples: ['bismi'] }],
        examples: [{ sentence: 'بسم الله', translation: 'in the name of God' }],
        alternatives: [{ part_of_speech: 'interjection', meaning: 'hi' }],
        audio_urls: { slow: 'https://cdn/slow.mp3', british: 'https://cdn/br.mp3', american: 'https://cdn/am.mp3' },
      }),
    }),
  )

  // Vocabulary: GET returns what has been POSTed so far (empty mount → the
  // in-reader save is observed) and POST records the saved word.
  await page.route('**/api/v1/vocabulary**', (route) => {
    const method = route.request().method()
    if (method === 'GET') {
      const words = [...savedWords]
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          words,
          total: words.length,
          stats: {
            total: words.length,
            new: words.length,
            learning: words.length,
            due: words.length,
            difficult: 0,
            mastered: 0,
            reviewedToday: 0,
            streak: 0,
          },
        }),
      })
    }
    if (method === 'POST') {
      const payload = route.request().postDataJSON()
      const created = savedWord(payload?.word ?? WORD)
      savedWords.push(created)
      return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(created) })
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ detail: 'not found' }) })
  })

  await page.route('**/api/v1/vocabulary/review/due**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ words: [] }) }),
  )
}

async function openReader(page: Page): Promise<void> {
  await page.goto(`/reader?bookId=${arScannedBook.book_id}`)
  await expect(page).not.toHaveURL(/auth/, { timeout: 15_000 })
  await expect(page.getByRole('region', { name: CONTENT_AREA })).toBeVisible({ timeout: 30_000 })
}

// Tap a word-level span.
//
// This MUST be a real tap, not a drag. `isTapGesture` allows at most
// TAP_MOVE_TOLERANCE_PX (5px) of travel between press and release precisely so
// that a deliberate one-word selection is not stolen by tap-to-translate —
// that drag-stays-a-selection behaviour is the D11 contract asserted by
// reader.spec.ts ("a one-word drag opens the actions instead of the translation
// popup"). The old helper dragged from 20% to 80% of the word width, which for
// any real Arabic glyph is far past 5px, so the reader correctly refused the
// gesture and the popup never opened.
//
// A plain click leaves a collapsed caret selection, and `resolveWordTap` already
// treats a collapsed selection as "the word under the pointer is the target",
// so no drag is needed to manufacture a selection. Mirrors reader.spec.ts's
// passing "a tap on one word opens the translation popup".
async function tapWord(page: Page, paragraphIndex: number, wordIndex: number): Promise<void> {
  const word = page.locator(`[data-paragraph-index="${paragraphIndex}"] [data-word-index="${wordIndex}"]`).first()
  await word.scrollIntoViewIfNeeded()
  const box = await word.boundingBox()
  if (!box) throw new Error('word not visible')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

test.describe('FP-4/FP-5: word details — translate, save, review', () => {
  test('tap-to-translate → word details sheet → save → Review link', async ({ page }) => {
    await authenticate(page)
    await stubEndpoints(page)
    await openReader(page)

    // Tap the first word of the first paragraph.
    await tapWord(page, 0, 0)

    // Translation popup opens with the enhanced payload.
    // The suite runs ar-SA, so the popup's aria-label is the translated
    // `reader.translation_panel_title` ("الترجمة"), not the English fallback
    // string. Matching 'Translation' never resolved.
    await expect(page.getByRole('tooltip', { name: 'الترجمة' })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByRole('tooltip', { name: 'الترجمة' })).toContainText('peace')

    // Open the full word details sheet. Both the popup trigger and the sheet
    // title render t('reader.word_details'), which is "تفاصيل الكلمة" under
    // ar-SA — the 'Word Details' fallback string only appears when the
    // translation key is missing, so it never matched here.
    await page.getByRole('button', { name: 'تفاصيل الكلمة' }).click()

    await expect(page.getByText('تفاصيل الكلمة')).toBeVisible({ timeout: 10_000 })
    // Rich definition + phonetic rendered LTR in the sheet.
    await expect(page.getByText('greeting')).toBeVisible()
    const phonetic = page.locator('span[dir="ltr"]', { hasText: 'bismi' })
    await expect(phonetic).toHaveCount(1)

    // All three pronunciation accents are offered (FP-5).
    await expect(page.getByRole('button', { name: 'Listen to pronunciation' })).toHaveCount(3)

    // Save → POST /vocabulary → saved chip + Review link.
    // The sheet renders t('reader.save_to_vocabulary') / t('reader.saved_to_vocabulary')
    // rather than the English fallback strings, so under ar-SA the accessible
    // names are "حفظ في المفردات" and "محفوظ في المفردات".
    await page.getByRole('button', { name: 'حفظ في المفردات' }).click()
    await expect(page.getByText('محفوظ في المفردات')).toBeVisible({ timeout: 10_000 })
    // review.start is translated too — "بدء المراجعة" under ar-SA.
    await expect(page.getByRole('button', { name: 'بدء المراجعة' })).toBeVisible()

    // Review link → vocabulary page lists the saved word.
    await page.getByRole('button', { name: 'بدء المراجعة' }).click()
    await expect(page.getByRole('heading', { name: /Vocabulary|المفردات/i, level: 1 })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText(WORD).first()).toBeVisible({ timeout: 10_000 })
  })
})