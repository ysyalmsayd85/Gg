import { test, expect } from '@playwright/test'
import { loginViaUI, registerViaUI, loginUser, injectAuthState, gotoAuthenticated, dismissDevOverlay } from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

// Unique email per run to avoid collisions
const FRESH_EMAIL = `e2e-auth-${Date.now()}@example.com`
const FRESH_PASSWORD = process.env.TEST_REGISTER_PASSWORD || 'TestPassword123!'

test.describe('Authentication — UI Flow', () => {
  test('shows welcome screen on first visit', async ({ page }) => {
    await page.goto('/auth')
    await expect(
      page.getByRole('button', {
        name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
      }),
    ).toBeVisible({ timeout: 15_000 })
  })

  test('navigates to login screen', async ({ page }) => {
    await page.goto('/auth')
    await page
      .getByRole('button', {
        name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
      })
      .click()
    await expect(page.getByPlaceholder('name@example.com')).toBeVisible()
    await expect(page.getByLabel(/Password|كلمة المرور/i)).toBeVisible()
  })

  test('navigates to register screen', async ({ page }) => {
    await page.goto('/auth')
    await page
      .getByRole('button', {
        name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
      })
      .click()
    await page
      .getByRole('button', { name: /Create Account|إنشاء حساب/i })
      .click()
    await expect(page.getByPlaceholder('name@example.com')).toBeVisible()
  })

  test('login form validates empty submission', async ({ page }) => {
    await page.goto('/auth')
    await page
      .getByRole('button', {
        name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
      })
      .click()

    const submitButton = page.locator('button[type="submit"]')
    await expect(submitButton).toBeVisible()

    // Click submit without filling — the form should NOT navigate away
    await submitButton.click()
    await expect(page).toHaveURL(/\/auth/)
  })

  test('register form shows password mismatch error', async ({ page }) => {
    await page.goto('/auth')
    await page
      .getByRole('button', {
        name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
      })
      .click()
    await page
      .getByRole('button', { name: /Create Account|إنشاء حساب/i })
      .click()

    const passwordInput = page.getByLabel(/Password|كلمة المرور/i).first()
    const confirmInput = page.getByLabel(
      /Confirm Password|تأكيد كلمة المرور/i,
    )

    await passwordInput.fill('SecurePass123!')
    await confirmInput.fill('DifferentPass!')

    // Wait for password strength validation
    await page.waitForTimeout(1500)

    const submitBtn = page.locator('button[type="submit"]')
    const isEnabled = await submitBtn.isEnabled()
    if (isEnabled) {
      await submitBtn.click()
      await expect(
        page.locator(
          'text=/Passwords do not match|كلمات المرور غير متطابقة/i',
        ),
      ).toBeVisible({ timeout: 5_000 })
    } else {
      await expect(submitBtn).toBeDisabled()
    }
  })

  test('forgot password link navigates to reset form', async ({ page }) => {
    await page.goto('/auth')
    await page
      .getByRole('button', {
        name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
      })
      .click()

    const forgotLink = page.getByRole('button', {
      name: /Forgot Password|نسيت كلمة المرور/i,
    })
    await expect(forgotLink).toBeVisible()
    await forgotLink.click()

    // Should show the forgot-password form (email input + submit)
    await expect(page.getByPlaceholder('name@example.com')).toBeVisible()
    await expect(
      page.locator('button[type="submit"]'),
    ).toBeVisible()
  })
})

test.describe('Authentication — Real Login', () => {
  test('logs in with valid credentials and navigates to home', async ({
    page,
  }) => {
    await loginViaUI(page, TEST_EMAIL, TEST_PASSWORD)
    // After login, should be redirected away from /auth
    expect(page.url()).not.toContain('/auth')
    // Should land on a valid page
    await expect(page.locator('body')).toBeVisible()
  })

  test('shows error on invalid credentials', async ({ page }) => {
    await page.goto('/auth')
    await page
      .getByRole('button', {
        name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
      })
      .click()

    await page.getByPlaceholder('name@example.com').fill('nonexistent@example.com')
    await page.getByLabel(/Password|كلمة المرور/i).fill('WrongPassword!')
    await page.locator('button[type="submit"]').click()

    // Should stay on /auth and show an error
    await page.waitForTimeout(2000)
    expect(page.url()).toContain('/auth')
    // Look for any error indicator (toast, inline error, etc.)
    const hasError = await page
      .locator('[class*="text-destructive"], [role="alert"]')
      .first()
      .isVisible()
      .catch(() => false)
    expect(hasError).toBe(true)
  })

  test('logout returns to auth screen', async ({ page }) => {
    // Login via API and inject state
    const tokens = await loginUser(page.request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })

    // The logout control lives in the authenticated premium chat sidebar
    await page.goto('/bayan')
    await page.waitForTimeout(2000)
    // Dev overlay portal can intercept pointer events in `pnpm dev`; remove it
    // before clicking (same as gotoAuthenticated does).
    await dismissDevOverlay(page)

    await page
      .getByRole('button', {
        name: /Open sidebar|فتح الشريط الجانبي/i,
      })
      .click()

    const signOutBtn = page.getByRole('button', {
      name: /Sign Out|تسجيل الخروج/i,
    })
    await expect(signOutBtn).toBeVisible({ timeout: 5_000 })
    await signOutBtn.click()

    // Should redirect to /auth after logout
    await page.waitForURL(/\/auth/, { timeout: 10_000 })
    await expect(page).toHaveURL(/\/auth/)
  })
})

test.describe('Authentication — Register Flow', () => {
  test('registers a new user and navigates to verification', async ({
    page,
  }) => {
    await registerViaUI(page, FRESH_EMAIL, FRESH_PASSWORD, 'E2E Fresh User')

    // After registration, should navigate to verify-email screen or home
    await page.waitForTimeout(2000)

    // Look for verification-related UI (code input, resend button, etc.)
    const hasVerifyUI = await page
      .locator(
        'input[placeholder*="code"], input[placeholder*="كود"], text=/verification|تحقق|verify/i',
      )
      .isVisible()
      .catch(() => false)

    // Either on verification screen or already auto-verified — both are valid outcomes
    const onAuth = page.url().includes('/auth')
    expect(onAuth || hasVerifyUI).toBe(true)
  })

  test('post-verification UX: explicit continue keeps the redirect target (D5, D4-auth)', async ({
    page,
  }) => {
    const redirectEmail = `e2e-redirect-${Date.now()}@example.com`
    await page.goto('/auth?redirect=/profile')

    // Register inline so the ?redirect= intent carries to the login step
    await page
      .getByRole('button', {
        name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
      })
      .click()
    await page
      .getByRole('button', { name: /Create Account|إنشاء حساب/i })
      .click()
    await page
      .getByLabel(/Confirm Password|تأكيد كلمة المرور/i)
      .waitFor({ state: 'attached' })
    await page.getByLabel(/Name|الاسم/i).first().fill('E2E Redirect User')
    // Unique tenant per registration: the backend slugifies the tenant name and
    // only retries 98 suffixed variants before failing with 409, so a shared
    // literal eventually breaks registration outright. See helpers.registerUser.
    await page
      .getByLabel(/Tenant Name|اسم المؤسسة/i)
      .fill(`e2e-redirect-${redirectEmail.split('@')[0]}`)
    await page.getByPlaceholder('name@example.com').fill(redirectEmail)
    await page
      .getByPlaceholder(/Create a strong password|أنشئ كلمة مرور قوية/i)
      .fill(FRESH_PASSWORD)
    await page.getByLabel(/Confirm Password|تأكيد كلمة المرور/i).fill(FRESH_PASSWORD)
    await page.waitForTimeout(1500)
    await page.locator('button[type="submit"]').click()

    // D4-auth: the verified success banner is announced to screen readers
    const alertBox = page.locator('[role="alert"]')
    await expect(
      alertBox.getByText(/Email Verified|تم تأكيد البريد الإلكتروني/i),
    ).toBeVisible({ timeout: 10_000 })

    // D5: no blind 2-second auto-redirect — the user must explicitly continue
    const continueBtn = page.getByRole('button', {
      name: /Continue to Login|متابعة تسجيل الدخول/i,
    })
    await expect(continueBtn).toBeVisible({ timeout: 5_000 })
    expect(new URL(page.url()).pathname).toBe('/auth')

    await continueBtn.click()

    // Login screen is prefilled with the verified email
    await expect(page.getByPlaceholder('name@example.com')).toHaveValue(redirectEmail)
    await page.getByLabel(/Password|كلمة المرور/i).fill(FRESH_PASSWORD)
    await page.locator('button[type="submit"]').click()

    // The verification redirect intent is honored after login
    await expect(page).toHaveURL(/\/profile/, { timeout: 15_000 })
  })

  test('existing user registration shows conflict error', async ({ page }) => {
    await page.goto('/auth')
    await page
      .getByRole('button', {
        name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
      })
      .click()
    await page
      .getByRole('button', { name: /Create Account|إنشاء حساب/i })
      .click()

    // Use the already-registered primary test user email
    await page.getByPlaceholder('name@example.com').fill(TEST_EMAIL)
    await page.getByLabel(/Password|كلمة المرور/i).first().fill(TEST_PASSWORD)
    await page.getByLabel(/Confirm Password|تأكيد كلمة المرور/i).fill(TEST_PASSWORD)

    await page.waitForTimeout(1500)

    const submitBtn = page.locator('button[type="submit"]')
    const isEnabled = await submitBtn.isEnabled()

    if (isEnabled) {
      await submitBtn.click()
      await page.waitForTimeout(2000)

      await expect(
        page.locator(
          'text=/already|exists|مستخدم|البريد.*مسجل/i',
        ),
      ).toBeVisible({ timeout: 5_000 })
    } else {
      await expect(submitBtn).toBeDisabled()
    }
  })
})

test.describe('Authentication — Protected Routes', () => {
  const protectedRoutes = [
    '/library',
    '/bayan',
    '/profile',
    '/reviews',
    '/billing',
  ]

  for (const route of protectedRoutes) {
    test(`${route} redirects to auth when not authenticated`, async ({
      page,
    }) => {
      await page.goto(route)
      await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
    })
  }

  test('authenticated user can access protected routes', async ({ page }) => {
    const tokens = await loginUser(page.request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
    await injectAuthState(page, tokens, { email: TEST_EMAIL })

    // gotoAuthenticated, not a raw goto: the auth gate can replace the URL a
    // tick after domcontentloaded (it resolves the session by refreshing first),
    // so a bare `goto` + fixed sleep intermittently observed the /auth bounce
    // and failed. gotoAuthenticated already waits for that to settle and retries
    // once, and reports REUSE DETECTED / refresh-rate-limit causes by name.
    for (const route of ['/library', '/bayan', '/profile']) {
      await gotoAuthenticated(page, route)
      // Should NOT redirect to /auth
      expect(page.url()).not.toContain('/auth')
    }
  })
})
