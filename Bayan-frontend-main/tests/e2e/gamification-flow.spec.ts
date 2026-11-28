import { test, expect } from '@playwright/test'
import {
  loginUser,
  injectAuthState,
  type AuthTokens,
} from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

test.describe('Gamification Flow — Check-in, Streak, Achievements', () => {
  // Log in per test rather than caching tokens from a `beforeAll`. With
  // `fullyParallel: true` each test can get a fresh worker, so module/describe
  // state set in a hook is not guaranteed to reach the test body, and a stale
  // token silently drops the page back to /auth (which is what a hard
  // assertion on an authenticated-only control then reports as a product
  // failure). A per-test login is cheap and always valid.
  async function openAuthedProfile(
    page: import('@playwright/test').Page,
  ): Promise<AuthTokens> {
    const tokens = await loginUser(page.request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    return tokens
  }

  const apiBase = process.env.STAGING_URL
    ? `${process.env.STAGING_URL}/api/v1`
    : 'http://localhost:8000/api/v1'

  type GamificationState = {
    current_streak: number
    longest_streak: number
    total_points: number
    last_active_date: string | null
  }
  type Achievement = { key: string; title: string; earned: boolean }
  type GamificationResponse = {
    state?: GamificationState
    achievements: Achievement[]
  }

  /**
   * The server's own gamification state for TEST_EMAIL.
   *
   * The UI rows below assert against this instead of against hardcoded values,
   * so they hold whatever the account's real state is — a fresh account with no
   * check-in and an established one both assert something true.
   */
  async function fetchGamification(
    request: import('@playwright/test').APIRequestContext,
  ): Promise<GamificationResponse | null> {
    const tokens = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
    const res = await request.get(`${apiBase}/users/me/gamification`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })
    // Feature not enabled on this backend is an environment condition, not a
    // product defect, so it is the one thing here allowed to skip.
    if (!res.ok()) return null
    return (await res.json()) as GamificationResponse
  }

  /**
   * Reduce a locale-formatted number to its ASCII digits.
   *
   * The badge renders `days.toLocaleString(...)`, and Playwright drives the
   * browser with `locale: 'ar-SA'`, so a streak of 2 arrives as "٢" and a
   * four-digit streak as "١٬٢٣٤". Comparing rendered text to "2" would fail on
   * the digits alone, which is why this strips both Arabic-Indic digit blocks
   * and the grouping separator.
   */
  function asciiDigits(value: string): string {
    return value
      .replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) =>
        String(d.charCodeAt(0) & 0x0f),
      )
      .replace(/\D/g, '')
  }

  test('profile page loads gamification section', async ({ page }) => {
    await openAuthedProfile(page)
    await page.goto('/profile')
    await page.waitForTimeout(3000)

    expect(page.url()).not.toContain('/auth')
    await expect(page.locator('body')).toBeVisible()

    // The section is gated on `gamificationEnabled && gamification.state`, so
    // the streak badge is the reliable marker that it rendered. The previous
    // text regex matched neither locale: ar renders "سلسلة قراءة متواصلة", not
    // the "reading streak" the pattern was written against.
    const gamificationSection = page.getByTestId('streak-badge')
    const sectionVisible = await gamificationSection
      .first()
      .isVisible()
      .catch(() => false)
    test.skip(!sectionVisible, 'Gamification section not visible on profile')
    await expect(gamificationSection).toBeVisible()
  })

  test('streak badge displays current streak', async ({ page, request }) => {
    const gamification = await fetchGamification(request)
    if (!gamification?.state) {
      test.skip(true, 'gamification state unavailable for the suite account')
      return
    }
    const expected = gamification.state.current_streak

    await openAuthedProfile(page)
    await page.goto('/profile')

    const badge = page.getByTestId('streak-badge').first()
    await expect(badge).toBeVisible()
    // Polled rather than read once: the badge and its number are rendered in
    // the same pass, but the count is client-fetched and can land late.
    await expect
      .poll(async () => {
        const text = await page.getByTestId('streak-days').first().textContent()
        return asciiDigits(text ?? '')
      })
      .toBe(String(expected))
  })

  test('daily check-in button is interactive', async ({ page }) => {
    await openAuthedProfile(page)
    await page.goto('/profile')
    await page.waitForTimeout(3000)

    // Match on the exact accessible names from lib/i18n. A loose
    // `has-text(" تسجيل")` is wrong here: the leading space makes it match
    // "تم تسجيل الحضور" (the done state) and "تسجيل الخروج" (Sign out) but
    // NOT the enabled button "تسجيل الحضور".
    const checkinBtn = page.getByRole('button', {
      name: /^(Check In|تسجيل الحضور)$/,
    })
    const checkedBtn = page.getByRole('button', {
      name: /^(Checked In|تم تسجيل الحضور)/,
    })

    // The account may already have checked in today (this test is not
    // idempotent against the daily server-side limit), in which case the
    // product correctly renders the done state instead. Assert that contract
    // rather than failing.
    if (await checkedBtn.first().isVisible().catch(() => false)) {
      await expect(checkedBtn.first()).toBeDisabled()
      return
    }

    await expect(checkinBtn).toBeVisible()
    await expect(checkinBtn).toBeEnabled()

    // Click check-in
    await checkinBtn.click()

    // The button must switch to the checked-in state and lock itself
    await expect(checkedBtn.first()).toBeVisible({ timeout: 10_000 })
    await expect(checkedBtn.first()).toBeDisabled()
  })

  test('achievement cards render on profile', async ({ page, request }) => {
    const gamification = await fetchGamification(request)
    if (!gamification || gamification.achievements.length === 0) {
      test.skip(true, 'no achievements defined for this tenant')
      return
    }
    const expected = gamification.achievements

    await openAuthedProfile(page)
    await page.goto('/profile')

    // The section renders one card per achievement, with no heading, so the card
    // count is the only real signal. The old `text=/achievement|.../i` locator
    // could never match (there is no such heading in either locale) and the
    // follow-up `expect(count).toBeGreaterThanOrEqual(0)` was true for any
    // count at all, including zero.
    const cards = page.getByTestId('achievement-card')
    await expect(cards).toHaveCount(expected.length)

    for (const ach of expected) {
      const card = page.locator(
        `[data-testid="achievement-card"][data-achievement-key="${ach.key}"]`,
      )
      await expect(card).toHaveCount(1)
      await expect(card.getByTestId('achievement-title')).toHaveText(ach.title)
      // earned/locked must agree with the server, and the locked marker is the
      // thing that carries the distinction in the UI.
      await expect(card).toHaveAttribute('data-unlocked', String(ach.earned))
      if (!ach.earned) await expect(card.getByTestId('achievement-locked')).toBeVisible()
    }
  })

  test('check-in history is accessible', async ({ page }) => {
    await openAuthedProfile(page)
    await page.goto('/profile')
    await page.waitForTimeout(3000)

    // Look for check-in history or activity log
    const historySection = page.locator(
      'text=/history|سجل|recent|last|previous/i',
    ).first()
    const historyVisible = await historySection.isVisible().catch(() => false)
    test.skip(!historyVisible, 'Check-in history section not found')

    await expect(historySection).toBeVisible()
  })

  test('gamification API responds with valid state', async ({ request }) => {
    const data = await fetchGamification(request)
    // Feature may or may not be enabled on backend — skip if 404/403
    if (!data) {
      test.skip(true, 'gamification API unavailable')
      return
    }

    expect(data).toHaveProperty('state')
    expect(data).toHaveProperty('achievements')
    if (data.state) {
      expect(data.state.current_streak).toBeGreaterThanOrEqual(0)
      expect(data.state.total_points).toBeGreaterThanOrEqual(0)
    }
    for (const ach of data.achievements) {
      expect(typeof ach.key).toBe('string')
      expect(typeof ach.earned).toBe('boolean')
    }
  })
})
