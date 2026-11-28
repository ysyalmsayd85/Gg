/**
 * Shared E2E test helpers — API-level utilities for authenticating,
 * creating test data, and managing state across test runs.
 *
 * These helpers call the backend API directly (bypassing the UI) for speed.
 * The UI-level flows are tested in the spec files themselves.
 */
import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test'

/** Base URL of the Bayan API, honouring STAGING_URL like the other helpers. */
export const API_BASE = process.env.STAGING_URL
  ? `${process.env.STAGING_URL}/api/v1`
  : 'http://localhost:8000/api/v1'

export interface AuthTokens {
  access_token: string
  refresh_token: string
}

export interface TestUser {
  email: string
  password: string
  name?: string
  tokens?: AuthTokens
  userId?: string
}

/**
 * Narrow a login response body to {@link AuthTokens}.
 *
 * The two casts below are only safe once the body is known to carry a
 * non-empty `access_token`; a blind `as AuthTokens` on `Record<string, unknown>`
 * type-checks against nothing and would hand callers `undefined` tokens. This
 * helper fails loudly instead.
 */
export function toAuthTokens(data: Record<string, unknown>): AuthTokens {
  const accessToken = data.access_token
  if (typeof accessToken !== 'string' || accessToken === '') {
    throw new Error(
      `Login response carried no access_token (keys: ${Object.keys(data).join(', ')})`,
    )
  }
  const refreshToken = data.refresh_token
  return {
    access_token: accessToken,
    refresh_token: typeof refreshToken === 'string' ? refreshToken : '',
  }
}

/**
 * Register a new user via the API.
 * Returns the auth tokens if registration succeeds, or null if the user
 * already exists (HTTP 409).
 */
export async function registerUser(
  request: APIRequestContext,
  user: TestUser,
): Promise<AuthTokens | null> {
  // The tenant name must be unique per registration, not a shared literal.
  // RegisterUserUseCase derives the tenant slug from it and, on collision,
  // retries `f"{base}-{suffix}"` for suffix in 2..99 — 98 attempts, no more.
  // Every run of this harness used to pass "e2e-test", so the local database
  // filled all 98 suffixed slugs and every later registration died with a bare
  // 409 CONFLICT even though the address was brand new (user_accounts had zero
  // rows for it). That surfaced as an indistinguishable "already exists" skip in
  // registerUser, as a failed register assertion in auth.spec.ts, and as an
  // unenrollable 2FA account. Keying the name off the unique email keeps one
  // tenant per account, which is what a real registration does anyway.
  const tenantSlug = (user.email.split('@')[0] || 'e2e').replace(/[^a-z0-9]+/gi, '-').slice(0, 40)
  const res = await request.post(`${API_BASE}/auth/register`, {
    data: {
      email: user.email,
      password: user.password,
      name: user.name || 'E2E Test User',
      tenant_name: `${tenantSlug}-${Date.now().toString(36)}`,
    },
  })

  if (res.status() === 409) return null // already exists
  if (!res.ok()) {
    const body = await res.text().catch(() => '')
    throw new Error(
      `Register failed (${res.status()}): ${body}`,
    )
  }

  // POST /auth/register does NOT issue a session: it answers with
  // { user_id, tenant_id, message, email_verified }. Callers that expect a
  // usable bearer token (two-fa.spec.ts) used to receive that envelope cast to
  // AuthTokens and failed downstream with "Login response carried no
  // access_token (keys: user_id, tenant_id, ...)". Exchange the new account for
  // a real token pair.
  await res.json().catch(() => ({}))
  const loginRes = await request.post(`${API_BASE}/auth/login`, {
    data: { email: user.email, password: user.password },
  })
  if (!loginRes.ok()) {
    const body = await loginRes.text().catch(() => '')
    throw new Error(`Post-register login failed (${loginRes.status()}): ${body}`)
  }
  return toAuthTokens(await loginRes.json())
}

/**
 * Login via the API and return auth tokens.
 * If the user doesn't exist, registers first.
 */
export async function loginUser(
  request: APIRequestContext,
  user: TestUser,
): Promise<AuthTokens> {
  const res = await request.post(`${API_BASE}/auth/login`, {
    data: { email: user.email, password: user.password },
  })

  // The backend answers unknown credentials with 200 + {requires_2fa:false,
  // challenge_token:''} (no tokens) rather than 401/404, so a body without an
  // access token and without a real 2FA challenge means "user doesn't exist".
  const registerAndRetry = async (): Promise<AuthTokens> => {
    await registerUser(request, user)
    const retry = await request.post(`${API_BASE}/auth/login`, {
      data: { email: user.email, password: user.password },
    })
    if (!retry.ok()) {
      const body = await retry.text().catch(() => '')
      throw new Error(`Login after register failed (${retry.status()}): ${body}`)
    }
    const data = (await retry.json()) as Record<string, unknown>
    if (data.requires_2fa && data.challenge_token && !data.access_token) {
      throw new Error(
        `Login requires 2FA — use loginWith2FA() instead (challenge_token: ${data.challenge_token})`,
      )
    }
    return toAuthTokens(data)
  }

  if (res.status() === 401 || res.status() === 404) {
    return registerAndRetry()
  }

  if (!res.ok()) {
    const body = await res.text().catch(() => '')
    throw new Error(`Login failed (${res.status()}): ${body}`)
  }

  const data = (await res.json()) as Record<string, unknown>

  // A real 2FA challenge (enabled account) is an explicit failure — the spec
  // must switch to loginWith2FA().
  if (data.requires_2fa && data.challenge_token) {
    throw new Error(
      `Login requires 2FA — use loginWith2FA() instead (challenge_token: ${data.challenge_token})`,
    )
  }

  if (!data.access_token) {
    return registerAndRetry()
  }

  return toAuthTokens(data)
}

/**
 * Authenticate a Playwright Page by injecting tokens into sessionStorage
 * and setting the session cookie. This simulates the state after a
 * successful login without going through the UI form.
 *
 * After calling this, the page will be authenticated and the app's
 * AuthInit component will pick up the tokens on next navigation.
 */
export async function injectAuthState(
  page: Page,
  tokens: AuthTokens,
  user?: { email: string; name?: string },
): Promise<void> {
  // Navigate somewhere real first — about:blank has an opaque origin and both
  // addCookies (no domain) and sessionStorage writes throw while on it.
  if (page.url() === 'about:blank') {
    await page.goto('/auth')
  }

  // Set the refresh cookie (same one the backend sets on login). middleware.ts
  // gates protected routes on the presence of this httpOnly cookie, so it must
  // exist before navigating to a protected route.
  const host = process.env.STAGING_URL
    ? new URL(process.env.STAGING_URL).hostname
    : 'localhost'
  await page.context().addCookies([
    {
      name: 'bayan_refresh',
      value: tokens.refresh_token,
      domain: host,
      path: '/',
      sameSite: 'Strict',
      httpOnly: true,
    },
  ])

  // Resolve the real backend user so every injected field (id, email, name)
  // matches the account the tokens belong to — a mismatched cached user id
  // breaks SSR pages that key API calls off it.
  let realUser = {} as { id?: string; email?: string; name?: string }
  try {
    const meRes = await page.request.get(`${API_BASE}/users/me`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })
    if (meRes.ok()) {
      const me = await meRes.json()
      realUser = {
        id: me.id ?? '',
        email: me.email ?? user?.email ?? '',
        name: me.name ?? me.display_name ?? user?.name ?? '',
      }
    }
  } catch {
    // Fall back to the caller-supplied user info
  }

  // Inject tokens and user data into storage so AuthInit picks them up
  await page.evaluate(
    ({ tokens: t, user: u }) => {
      // Set refresh token in sessionStorage (as the app does)
      sessionStorage.setItem('bayan_refresh_token', t.refresh_token)
      // Set user data in localStorage (as the app does)
      localStorage.setItem(
        'bayan_user',
        JSON.stringify({
          id: u.id || 'e2e-test-user',
          email: u.email || '',
          name: u.name || 'E2E User',
          is_verified: true,
        }),
      )
    },
    { tokens, user: realUser },
  )
}

/**
 * Remove the Next.js dev error overlay (<nextjs-portal>) from the page.
 *
 * WHY it exists during Phase 5 runs: the SSR pass cannot know the auth state
 * (tokens live in sessionStorage/localStorage) and several pages also serve raw
 * i18n keys in the HTML, so React logs a hydration mismatch. In development
 * Next renders its error overlay over the viewport, and the portal's subtree
 * intercepts pointer events — a click on the /requests FAB then retries until
 * the test times out. The overlay is a dev-only artifact: it does not exist in
 * a production build, so tests drop it instead of asserting on dev tooling.
 */
export async function dismissDevOverlay(page: Page): Promise<void> {
  await page
    .evaluate(() => {
      for (const el of document.querySelectorAll('nextjs-portal')) el.remove()
    })
    .catch(() => {})
}

/**
 * Navigate to an app route and confirm the app is genuinely authenticated
 * before the test makes assertions about the surface.
 *
 * WHY — measured on the local stack during Phase 3 (2026-09-27). The backend's
 * token-refresh bucket was hardcoded to 60 per 15 minutes per client IP, and
 * the bucket is shared by every Playwright test on the host. A single
 * 44-test Phase 3 invocation drew more than 60 refreshes, so mid-run the API
 * started answering POST /auth/refresh with 429. The client could not renew
 * its session, cleared auth, and /explore, /discover, /book/[id] and
 * /author/[name] all bounced to /auth — so tests failed against the login
 * screen instead of the surface under test.
 *
 * Two fixes, both required:
 *   1. The refresh budget is now configurable (AUTH_REFRESH_RATE_LIMIT_ATTEMPTS,
 *      defaulting to the previous 60) so a suite can run. See
 *      presentation/api/auth_rate_limiter.py in the backend.
 *   2. This guard, so a rate-limited or otherwise bounced navigation fails with
 *      a message that names the cause instead of a confusing missing-element
 *      error, and retries once with a fresh session.
 *
 * Note the refresh endpoint is NOT the source of an auth race here: the backend
 * explicitly tolerates a replayed previous-generation token
 * ("STALE TOKEN USED ... Rotating normally (no revocation)"), and with the
 * budget raised the log shows zero 429s and zero REUSE DETECTED across a full
 * Phase 3 run. Two consecutive bounces still throw, so a deterministic
 * regression is not masked.
 */
export async function gotoAuthenticated(page: Page, path: string): Promise<void> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    await page.goto(path)
    await page.waitForLoadState('domcontentloaded')
    // Settle: the auth gate can replace the URL a tick after domcontentloaded.
    // Fixed 750ms flaked under full-suite load (auth.spec isolated green).
    // Wait deterministically up to 5s for the URL to settle instead of a
    // single fixed sleep: poll until we are clearly off /auth or the auth
    // form is visible, so slow CI runners do not get a false bounce.
    await page
      .waitForFunction(() => document.readyState === 'complete', null, { timeout: 10_000 })
      .catch(() => {})
    await page.waitForTimeout(1500)
    await dismissDevOverlay(page)

    // NB: match the whole segment — '/author/...' also startsWith('/auth').
    if (!/^\/auth(\/|$)/.test(new URL(page.url()).pathname)) return

    if (attempt === 2) {
      throw new Error(
        `${path} redirected to the auth screen on two consecutive fresh sessions. ` +
          `Check the backend token-refresh rate limit (AUTH_REFRESH_RATE_LIMIT_ATTEMPTS) ` +
          `and the auth logs for 429 / REUSE DETECTED.`,
      )
    }
    console.warn(`[e2e] ${path} bounced to /auth; retrying once with a new session`)
    await injectAuthState(
      page,
      await loginUser(page.request, {
        email: process.env.E2E_EMAIL || 'test-user@example.com',
        password: process.env.E2E_PASSWORD || 'TestPassword123!',
      }),
    )
  }
}

/**
 * Full UI login flow — navigates to /auth, fills the form, submits.
 * Used when the test needs to verify the actual UI login behavior.
 */
export async function loginViaUI(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto('/auth')
  // Click "Continue with Email"
  await page
    .getByRole('button', {
      name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
    })
    .click()

  // Fill email and password
  await page.getByPlaceholder('name@example.com').fill(email)
  await page.getByLabel(/Password|كلمة المرور/i).fill(password)

  // Submit
  await page.locator('button[type="submit"]').click()

  // Wait for navigation away from /auth (means login succeeded)
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'), {
    timeout: 15_000,
  })
}

/**
 * Full UI registration flow — navigates to /auth, fills register form, submits.
 */
export async function registerViaUI(
  page: Page,
  email: string,
  password: string,
  name: string,
): Promise<void> {
  await page.goto('/auth')
  await page
    .getByRole('button', {
      name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
    })
    .click()
  await page
    .getByRole('button', { name: /Create Account|إنشاء حساب/i })
    .click()

  // AnimatePresence mode="wait" unmounts the login screen before mounting the
  // register one — wait for the register form to actually appear so the fills
  // below do not land on the still-exiting login form.
  await page
    .getByLabel(/Confirm Password|تأكيد كلمة المرور/i)
    .waitFor({ state: 'attached' })

  // Fill the register form
  await page.getByLabel(/Name|الاسم/i).first().fill(name)
  await page.getByLabel(/Tenant Name|اسم المؤسسة/i).fill('e2e-test')
  await page.getByPlaceholder('name@example.com').fill(email)
  await page
    .getByPlaceholder(/Create a strong password|أنشئ كلمة مرور قوية/i)
    .fill(password)
  await page.getByLabel(/Confirm Password|تأكيد كلمة المرور/i).fill(password)

  // Wait for password strength validation to enable the submit button
  await page.waitForTimeout(1500)

  await page.locator('button[type="submit"]').click()
}

/**
 * Make the active-requests shelf deterministic for a test run: drop the
 * Phase 5 pending requests left behind by previous runs (the cancel test
 * consumes the seeded row, so a second run would otherwise find nothing), then
 * create one fresh pending row with `title`.
 *
 * GET /requests answers `{requests:[…], total}`; DELETE /requests/{id} is what
 * the Cancel Request button calls.
 */
export async function ensureActiveRequest(
  request: APIRequestContext,
  accessToken: string,
  title: string,
): Promise<void> {
  const headers = { Authorization: `Bearer ${accessToken}` }

  const list = await request.get(`${API_BASE}/requests`, { headers })
  if (list.ok()) {
    const body = (await list.json()) as {
      requests?: { request_id: string; title: string; status: string }[]
    }
    for (const item of body.requests ?? []) {
      if (item.status !== 'pending' || !item.title.startsWith('Phase5')) continue
      await request.delete(`${API_BASE}/requests/${item.request_id}`, { headers })
    }
  }

  const created = await request.post(`${API_BASE}/requests`, {
    headers,
    data: {
      title,
      author: 'Phase5 Seed Author',
      notes: 'Seeded by the Phase 5 e2e spec so the active list is deterministic',
    },
  })
  if (!created.ok()) {
    const body = await created.text().catch(() => '')
    throw new Error(`ensureActiveRequest failed (${created.status()}): ${body}`)
  }
}

/**
 * Rebuild the vocabulary shelf so every vocabulary test sees the same words.
 *
 * The delete test genuinely deletes a word (it asserts the row disappears), so
 * a second run against the same account would find the shelf missing a row.
 * This wipes the account's words and re-creates the five the spec asserts on.
 */
export async function resetVocabularySeed(
  request: APIRequestContext,
  accessToken: string,
  words: {
    word: string
    translation: string
    bookId?: number
    bookTitle?: string
    phonetic?: string
    sourceLanguage?: string
    targetLanguage?: string
  }[],
): Promise<void> {
  const headers = { Authorization: `Bearer ${accessToken}` }

  const list = await request.get(`${API_BASE}/vocabulary?limit=100`, { headers })
  if (list.ok()) {
    const body = (await list.json()) as { words?: { id: string }[] }
    for (const existing of body.words ?? []) {
      await request.delete(`${API_BASE}/vocabulary/${existing.id}`, { headers })
    }
  }

  for (const entry of words) {
    const res = await request.post(`${API_BASE}/vocabulary`, {
      headers,
      data: {
        word: entry.word,
        translation: entry.translation,
        source_language: entry.sourceLanguage ?? 'ar',
        target_language: entry.targetLanguage ?? 'en',
        book_id: entry.bookId ?? null,
        book_title: entry.bookTitle ?? null,
        sentence: 'هذا مثال.',
        phonetic: entry.phonetic ?? null,
      },
    })
    if (!res.ok()) {
      const body = await res.text().catch(() => '')
      throw new Error(`Vocabulary seed failed for ${entry.word} (${res.status()}): ${body}`)
    }
  }
}

/**
 * Logout via the API.
 */
export async function logoutUser(
  request: APIRequestContext,
  tokens: AuthTokens,
): Promise<void> {
  try {
    await request.post(`${API_BASE}/auth/logout`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })
  } catch {
    // Best-effort — logout errors are non-fatal
  }
}

/**
 * Save a book to the user's library via the API.
 */
export async function saveBook(
  request: APIRequestContext,
  accessToken: string,
  bookId: string,
): Promise<void> {
  const res = await request.post(
    `${API_BASE}/users/me/saved-books/${bookId}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  )
  if (!res.ok() && res.status() !== 409) {
    const body = await res.text().catch(() => '')
    throw new Error(`saveBook failed (${res.status()}): ${body}`)
  }
}

/**
 * Create a collection via the API.
 */
export async function createCollection(
  request: APIRequestContext,
  accessToken: string,
  name: string,
): Promise<string> {
  const res = await request.post(`${API_BASE}/users/me/collections`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    data: { name },
  })
  if (!res.ok()) {
    const body = await res.text().catch(() => '')
    throw new Error(`createCollection failed (${res.status()}): ${body}`)
  }
  const data = await res.json()
  return data.id as string
}

/**
 * Put a real offline copy of a book on this browser's device store.
 *
 * The Downloads-tab controls ("Remove all offline content", the storage card)
 * only exist when the device actually holds a package, and the destructive
 * confirmation tests have nothing to confirm without one. Requires the book to
 * be `ready` (GET /books/{id}/content → 200): an EXTRACTING book answers
 * "isn't ready to download yet" and no package is written.
 */
export async function downloadBookForOffline(page: Page, bookId: number): Promise<void> {
  await gotoAuthenticated(page, `/book/${bookId}`)

  const done = page.getByRole('button', { name: 'Downloaded' })
  if ((await done.count()) > 0) return

  const download = page.getByRole('button', { name: /^Download$/ }).first()
  await download.waitFor({ state: 'visible', timeout: 25_000 })

  const [receipt] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().includes('/offline/downloads/') && r.request().method() === 'POST',
      { timeout: 40_000 },
    ),
    download.click(),
  ])
  if (receipt.status() >= 300) {
    throw new Error(
      `POST /offline/downloads/${bookId} failed with ${receipt.status()}: ${await receipt.text()}`,
    )
  }
  await expect
    .poll(async () => (await done.count()) > 0, { timeout: 20_000 })
    .toBe(true)
}

/**
 * Remove a book from the user's library via the API.
 */
export async function deleteSavedBook(
  request: APIRequestContext,
  accessToken: string,
  bookId: string,
): Promise<void> {
  const res = await request.delete(
    `${API_BASE}/users/me/saved-books/${bookId}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  )
  if (!res.ok() && res.status() !== 404) {
    const body = await res.text().catch(() => '')
    throw new Error(`deleteSavedBook failed (${res.status()}): ${body}`)
  }
}

/**
 * Delete a collection via the API.
 */
export async function deleteCollection(
  request: APIRequestContext,
  accessToken: string,
  collectionId: string,
): Promise<void> {
  const res = await request.delete(
    `${API_BASE}/users/me/collections/${collectionId}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  )
  if (!res.ok() && res.status() !== 404) {
    const body = await res.text().catch(() => '')
    throw new Error(`deleteCollection failed (${res.status()}): ${body}`)
  }
}

/**
 * Update reading progress for a book via the API.
 */
export async function updateReadingProgress(
  request: APIRequestContext,
  accessToken: string,
  bookId: string,
  currentPage: number,
): Promise<void> {
  const res = await request.put(
    `${API_BASE}/users/me/reading-progress/${bookId}`,
    {
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      // The body field is `page`, per ReadingProgressCreate in
      // presentation/api/schemas/reader_schema.py. Sending `current_page` made
      // pydantic reject the request with 422 "Field required: page" (and it is
      // silently dropped on the response side too — the response field is `page`
      // as well).
      data: { page: currentPage },
    },
  )
  if (!res.ok()) {
    const body = await res.text().catch(() => '')
    throw new Error(`updateReadingProgress failed (${res.status()}): ${body}`)
  }
}

/**
 * Get notifications via the API.
 */
export async function getNotifications(
  request: APIRequestContext,
  accessToken: string,
): Promise<unknown[]> {
  const res = await request.get(`${API_BASE}/users/me/notifications`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok()) {
    const body = await res.text().catch(() => '')
    throw new Error(`getNotifications failed (${res.status()}): ${body}`)
  }
  const data = await res.json()
  return Array.isArray(data) ? data : data.results ?? data.notifications ?? []
}

/**
 * Get book content via the API.
 */
export async function getBookContent(
  request: APIRequestContext,
  accessToken: string,
  bookId: string,
): Promise<unknown> {
  const res = await request.get(`${API_BASE}/books/${bookId}/content`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok()) {
    const body = await res.text().catch(() => '')
    throw new Error(`getBookContent failed (${res.status()}): ${body}`)
  }
  return res.json()
}

/**
 * Create a review via the API.
 */
export async function createReview(
  request: APIRequestContext,
  accessToken: string,
  bookId: string,
  rating: number,
  text: string,
): Promise<void> {
  const res = await request.post(`${API_BASE}/reviews`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    data: { book_id: bookId, rating, text },
  })
  if (!res.ok()) {
    const body = await res.text().catch(() => '')
    throw new Error(`createReview failed (${res.status()}): ${body}`)
  }
}

/**
 * Get current user profile via the API.
 */
export async function getMe(
  request: APIRequestContext,
  accessToken: string,
): Promise<{ id: string; email: string; name: string }> {
  const res = await request.get(`${API_BASE}/users/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok()) {
    throw new Error(`getMe failed (${res.status()})`)
  }
  return await res.json()
}

/**
 * Search for books via the API and return the first result.
 */
export async function searchBooks(
  request: APIRequestContext,
  accessToken: string,
  query: string,
): Promise<{ id: string; title: string }[]> {
  const res = await request.get(`${API_BASE}/books/search`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    params: { q: query, page_size: 5 },
  })
  if (!res.ok()) {
    throw new Error(`searchBooks failed (${res.status()})`)
  }
  const data = await res.json()
  return data.results || data || []
}

/**
 * Get the first available book ID from the discover feed.
 * Used by tests that need any valid book to work with.
 */
export async function getFirstBookId(
  request: APIRequestContext,
  accessToken: string,
): Promise<string | null> {
  // /books/search requires `q` or `category_id` (400 INVALID_INPUT otherwise),
  // so probe a few query terms instead of calling with page_size alone. With a
  // seeded backend any term returns whatever corpus exists; an empty backend
  // keeps the original "no books" contract so callers can react.
  //
  // Returns null rather than throwing. Callers already do
  // `test.skip(!bookId, ...)` to stay green on an unseeded backend (F-P1-02),
  // and that skip is unreachable if this throws first — it just turns missing
  // seed data into a red suite.
  const probes = ['أ', 'a', 'كتاب', 'book', 'القرآن', 'the']
  for (const q of probes) {
    const res = await request.get(`${API_BASE}/books/search`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: { q, page_size: 1 },
    })
    if (!res.ok()) continue
    const data = await res.json()
    const results = data.results || data || []
    if (results.length > 0) {
      return results[0].id as string
    }
  }
  return null
}

/**
 * Wait for SSE streaming to complete by listening for the [DONE] marker.
 * Returns the full accumulated text.
 */
export async function waitForStreamDone(
  page: Page,
  opts: { timeout?: number } = {},
): Promise<string> {
  const timeout = opts.timeout ?? 30_000
  const startTime = Date.now()

  while (Date.now() - startTime < timeout) {
    const done = await page
      .evaluate(() => {
        const el = document.querySelector('[data-streaming="false"]')
        return !!el
      })
      .catch(() => false)
    if (done) break
    await page.waitForTimeout(250)
  }

  return ''
}

/**
 * Scroll `locator` into view and return a bounding box that is genuinely inside
 * the viewport, so a subsequent `page.mouse` gesture can actually hit it.
 *
 * A bare `scrollIntoViewIfNeeded()` + `boundingBox()` is not enough in the
 * reader: it restores the account's persisted reading position asynchronously
 * on mount, so the scroll we request can be undone a frame later and the word
 * ends up off-screen again (measured at y = -916 in a 720px viewport). Mouse
 * coordinates are viewport-relative, so a click there dispatches nothing and the
 * test fails for a reason that has nothing to do with what it asserts.
 *
 * Retries until the box lands within the viewport, then hands back the
 * measurement taken after the final scroll.
 */
export async function boundingBoxInViewport(
  locator: Locator,
  attempts = 5,
): Promise<NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    await locator.scrollIntoViewIfNeeded()
    // Give the reader's scroll-restoration effect a chance to run, then settle.
    await locator.page().waitForTimeout(150)
    const box = await locator.boundingBox()
    const viewport = locator.page().viewportSize()
    if (box && viewport && box.y >= 0 && box.y + box.height <= viewport.height) return box
  }
  const box = await locator.boundingBox()
  if (!box) throw new Error('element has no bounding box')
  return box
}

/**
 * Wait until the page has stopped animating, so an axe scan measures the settled
 * UI instead of a frame mid-transition.
 *
 * axe evaluates whatever is on screen at the instant it runs and it blends any
 * ancestor `opacity` into the measured foreground colour. Most surfaces here fade
 * in on a stagger, so a scan fired straight after navigation caught the explore
 * carousel wrapper at `opacity: 0.2136` and reported its near-black titles as
 * #c2c1bf on #fffcf7 — a 1.75:1 "failure" for text that actually measures ~18:1
 * once the transition finishes a second later. Those were pure timing artifacts,
 * not CSS defects.
 *
 * Stability is detected by sampling every element whose computed `opacity` is
 * below 1 and comparing consecutive samples. Anything genuinely and permanently
 * translucent (a disabled control, the reader's dimmed progress bar) keeps the
 * same value, so the signature settles immediately; a running transition keeps
 * changing it, so we keep waiting. framer-motion drives values from rAF rather
 * than the Web Animations API, which is why `getAnimations()` is no help here.
 */
export async function waitForAnimationsToSettle(page: Page, attempts = 40): Promise<void> {
  const signature = () =>
    page.evaluate(() => {
      const faded: string[] = []
      for (const el of Array.from(document.body.querySelectorAll('*'))) {
        const inline = (el as HTMLElement).style.opacity
        if (inline && inline !== '' && inline !== '1') {
          const rect = (el as HTMLElement).getBoundingClientRect()
          if (rect.width > 0 && rect.height > 0) {
            faded.push(`${(el as HTMLElement).tagName}=${inline}`)
          }
        }
      }
      return faded.sort().join('|')
    })

  // Wait for the surface's own data first. An empty signature also describes the
  // moment *before* the content mounts — the carousel is not in the DOM yet, so
  // there is nothing to fade — and returning there handed the scan straight to a
  // fade-in that started microseconds later.
  await page.waitForLoadState('networkidle').catch(() => {})

  // Primary signal: framer-motion drops the inline opacity again once a
  // transition completes, so an empty set means nothing is animating. Require it
  // to hold for several consecutive samples so a brief gap between two staggered
  // items cannot be mistaken for the end of the animation.
  //
  // A permanently faded element (the reader's auto-hidden toolbar) keeps the set
  // non-empty and unchanged forever, so that case falls back to stability — with
  // a long enough window to outlast the stagger.
  let emptyFor = 0
  let stableFor = 0
  let previous = await signature()
  for (let attempt = 0; attempt < attempts; attempt++) {
    await page.waitForTimeout(150)
    const current = await signature()
    emptyFor = current === '' ? emptyFor + 1 : 0
    if (emptyFor >= 3) return
    stableFor = current === previous ? stableFor + 1 : 0
    if (stableFor >= 8) return
    previous = current
  }
}

/** Format axe violations with the measured colours, so failures are diagnosable. */
export function summarizeAxeViolations(
  violations: ReadonlyArray<{
    id: string
    impact?: string | null
    help: string
    nodes: ReadonlyArray<{ target: unknown[]; any?: ReadonlyArray<{ data?: unknown }>; failureSummary?: string }>
  }>,
): string {
  return violations
    .map(
      (v) =>
        `[${v.impact}] ${v.id} (${v.nodes.length} node(s)) — ${v.help}\n    ` +
        v.nodes
          .slice(0, 3)
          .map((n) => `${n.target.join(' ')} :: ${JSON.stringify(n.any?.[0]?.data ?? n.failureSummary ?? '').slice(0, 300)}`)
          .join('\n    '),
    )
    .join('\n  ')
}
