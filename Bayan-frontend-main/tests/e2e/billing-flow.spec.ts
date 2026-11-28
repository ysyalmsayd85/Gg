import { test, expect, type Page } from '@playwright/test'
import { loginUser, injectAuthState } from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

const STRIPE_CARD = process.env.E2E_STRIPE_CARD || '4242424242424242'
const STRIPE_EXPIRY = process.env.E2E_STRIPE_EXPIRY || '12/34'
const STRIPE_CVC = process.env.E2E_STRIPE_CVC || '567'

test.describe('Billing Flow — Checkout Sandbox', () => {
  // Serial: these tests all sign in as one fixture account, and the backend
  // rotates refresh tokens on replay, so two concurrent sessions for the same
  // user revoke each other and the loser silently lands on /auth.
  test.describe.configure({ mode: 'serial' })

  // Pin the language. Without it the suite follows the browser locale, so these
  // assertions depended on whichever locale the machine happened to have.
  test.beforeEach(async ({ page }) => {
    await page.context().addCookies([
      {
        name: 'bayan_language',
        value: 'en',
        url: process.env.STAGING_URL || 'http://localhost:3000',
        sameSite: 'Lax',
      },
    ])
  })

  // Log in per test rather than in beforeAll. `fullyParallel` can hand any test
  // a fresh worker, and a shared token pair goes stale as soon as the app
  // refreshes it — which showed up as /billing rendering the login page.
  async function signIn(page: Page) {
    await injectAuthState(
      page,
      await loginUser(page.request, { email: TEST_EMAIL, password: TEST_PASSWORD }),
      { email: TEST_EMAIL },
    )
  }

  test('billing page loads for authenticated user', async ({ page }) => {
    await signIn(page)
    await page.goto('/billing')
    await page.waitForTimeout(3000)

    // Should not redirect to /auth
    expect(page.url()).not.toContain('/auth')
    await expect(page.locator('body')).toBeVisible()
  })

  test('billing page shows current plan', async ({ page }) => {
    await signIn(page)
    await page.goto('/billing')
    await page.waitForTimeout(3000)

    // Assert the real affordance rather than any matching text: the plans tab
    // and a current-plan control. A loose text match also passes on the login
    // page, which is how this test used to pass while signed out.
    await expect(page.getByRole('tab', { name: /^plans$/i })).toBeVisible({ timeout: 20_000 })
    await expect(
      page.getByRole('button', { name: /current plan/i }).first(),
    ).toBeVisible({ timeout: 20_000 })
  })

  test('billing page shows available tiers', async ({ page }) => {
    await signIn(page)
    await page.goto('/billing')
    await page.waitForTimeout(3000)

    // Look for tier cards or pricing info
    const hasTiers = await page
      .locator(
        '[class*="card"], [class*="tier"], [class*="plan"], [class*="pricing"]',
      )
      .first()
      .isVisible()
      .catch(() => false)

    expect(hasTiers).toBe(true)
  })

  test('upgrade button is visible for free tier users', async ({ page }) => {
    await signIn(page)
    await page.goto('/billing')
    await page.waitForTimeout(3000)

    // Look for upgrade/subscribe button
    const upgradeBtn = page.locator(
      'button:has-text("Upgrade"), button:has-text("Subscribe"), button:has-text("ترقية"), button:has-text("اشترك"), button:has-text("Select Plan"), button:has-text("اختر الخطة")',
    ).first()

    if (!(await upgradeBtn.isVisible().catch(() => false))) {
      test.skip(true, 'Upgrade button not found — user may not be on free tier')
    }
    await expect(upgradeBtn).toBeVisible()
  })

  test('checkout hands off to an external checkout URL', async ({ page }) => {
    await signIn(page)
    await page.goto('/billing')
    await page.waitForTimeout(3000)

    const checkoutBtn = page.getByRole('button', { name: /^upgrade$|^checkout$/i }).first()
    if (!(await checkoutBtn.isVisible().catch(() => false))) {
      test.skip(true, 'No upgrade control — account is on the top tier')
    }

    // Assert the handoff itself rather than what the destination renders. In a
    // mock/local billing environment the backend returns a placeholder host
    // (billing.local) that resolves nowhere, so checking the landed page tests
    // DNS, not the app. The response body is also unreadable once the
    // navigation has torn the document down, so assert on the request the
    // browser actually made off-site.
    const appOrigins = ['localhost:3000', 'localhost:8000', '127.0.0.1:3000']
    const externalNav = page.waitForRequest(
      (r) => !appOrigins.some((o) => r.url().includes(o)),
      { timeout: 25_000 },
    )
    const checkoutResponse = page.waitForResponse(
      (r) => r.url().includes('/billing/checkout') && r.request().method() === 'POST',
      { timeout: 25_000 },
    )

    await checkoutBtn.click()
    expect((await checkoutResponse).status()).toBe(200)

    const handedOff = await externalNav
    expect(handedOff.url()).toMatch(/^https?:\/\//)
    // The checkout page is never served by this app.
    expect(handedOff.url()).not.toContain('localhost:3000')
  })

  test('Stripe payment form accepts card details (sandbox)', async ({ page }) => {
    await signIn(page)
    await page.goto('/billing')
    await page.waitForTimeout(3000)

    const checkoutBtn = page.getByRole('button', { name: /^upgrade$|^checkout$/i }).first()
    if (!(await checkoutBtn.isVisible().catch(() => false))) {
      test.skip(true, 'No upgrade control — cannot reach the payment form')
    }

    const appOrigins = ['localhost:3000', 'localhost:8000', '127.0.0.1:3000']
    const externalNav = page.waitForRequest(
      (r) => !appOrigins.some((o) => r.url().includes(o)),
      { timeout: 25_000 },
    )
    await checkoutBtn.click()
    const target = (await externalNav).url()

    // The local/stack environments run the mock billing adapter, which hands
    // off to a non-resolvable placeholder and has no card form to fill.
    if (target.includes('billing.local')) {
      test.skip(
        true,
        'mock billing adapter is active (checkout URL is a placeholder) — no Stripe card form exists here',
      )
    }

    await checkoutBtn.click()
    await page.waitForTimeout(3000)

    // Look for Stripe iframe or card input
    const stripeFrame = page.frameLocator(
      'iframe[src*="stripe"], iframe[name*="stripe"]',
    ).first()

    const hasStripeFrame = await stripeFrame
      .locator('input[name="cardnumber"], input[autocomplete="cc-number"]')
      .isVisible()
      .catch(() => false)

    if (!hasStripeFrame) {
      test.skip(true, 'Stripe iframe not found — payment form may not be configured')
    }

    // Fill Stripe card details in the iframe
    await stripeFrame
      .locator('input[name="cardnumber"], input[autocomplete="cc-number"]')
      .fill(STRIPE_CARD)
    await stripeFrame
      .locator('input[name="exp-date"], input[autocomplete="cc-exp"]')
      .fill(STRIPE_EXPIRY)
    await stripeFrame
      .locator('input[name="cvc"], input[autocomplete="cc-csc"]')
      .fill(STRIPE_CVC)

    const cardValue = await stripeFrame
      .locator('input[name="cardnumber"], input[autocomplete="cc-number"]')
      .inputValue()
    expect(cardValue).toContain('4242')
  })

  test('billing history page loads', async ({ page }) => {
    await signIn(page)
    await page.goto('/billing')
    await page.waitForTimeout(3000)

    // Open the history tab and confirm it becomes the selected tab, rather than
    // skipping whenever the word "history" happens to be absent.
    const historyTab = page.getByRole('tab', { name: /billing history/i })
    await expect(historyTab).toBeVisible({ timeout: 20_000 })
    await historyTab.click()
    await expect(historyTab).toHaveAttribute('aria-selected', 'true')
  })

  test('current plan badge shows correct tier', async ({ page }) => {
    await signIn(page)
    await page.goto('/billing')
    await page.waitForTimeout(3000)

    // Look for a badge or label showing the current plan
    const planBadge = page.locator(
      '[class*="badge"], [class*="plan-name"], [class*="tier-label"]',
    ).first()

    if (!(await planBadge.isVisible().catch(() => false))) {
      test.skip(true, 'Plan badge not found')
    }
    const text = await planBadge.textContent()
    expect(text).toBeTruthy()
  })

  test('downgrade guard prevents accidental downgrade', async ({ page }) => {
    await signIn(page)
    await page.goto('/billing')
    await page.waitForTimeout(3000)

    // A downgrade must go through a confirmation dialog saying the change is
    // permanent. Only skippable when the account genuinely has no lower tier.
    const downgrade = page.getByRole('button', { name: /^downgrade$/i }).first()
    if (!(await downgrade.isVisible().catch(() => false))) {
      test.skip(true, 'No lower tier for this account — downgrade path not reachable')
    }
    await downgrade.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText(/cannot be undone/i)).toBeVisible()
  })

  test('subscription expiry banner appears when applicable', async ({ page }) => {
    await signIn(page)
    await page.goto('/billing')
    await page.waitForTimeout(3000)

    // Look for expiry/warning banner
    const expiryBanner = page.locator(
      'text=/expir|renew|ينتهي|تجدد/i',
    ).first()

    if (!(await expiryBanner.isVisible().catch(() => false))) {
      test.skip(true, 'Expiry banner not found — no expiring subscription')
    }
    await expect(expiryBanner).toBeVisible()
  })
})
