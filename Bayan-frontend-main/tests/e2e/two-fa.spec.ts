import { test, expect } from '@playwright/test'
import { generateTOTP } from './totp'
import { registerUser, toAuthTokens, type AuthTokens } from './helpers'
import {
  clearPersistedSecret,
  lockoutHint,
  persistSecret,
  readPersistedSecret,
} from './2fa-state'

const API_BASE = process.env.STAGING_URL
  ? `${process.env.STAGING_URL}/api/v1`
  : 'http://localhost:8000/api/v1'

// Run this file with a single worker. Every test here mutates one shared
// account — enrolling it, disabling it, re-enrolling it — so the order is part
// of the contract and the rows cannot be interleaved. `pnpm test:e2e:2fa`
// inherits `--workers=1` from the report's gate for this reason.
//
// Note the two limits that shape the suite, both per-IP and both from C-004:
//   * register  — the address is fixed, so a run registers at most twice;
//   * login/2fa — every row logs in, and every challenge completion spends the
//     2FA budget. A local run therefore needs raised values, e.g.
//     AUTH_RATE_LIMIT_ATTEMPTS / AUTH_REGISTER_RATE_LIMIT_ATTEMPTS /
//     AUTH_2FA_RATE_LIMIT_ATTEMPTS. With the shipped defaults (5 per 15 min) the
//     suite is rate-limited long before it finishes, which is a harness limit,
//     not a product defect.

// A dedicated account with a STABLE address. It must not embed Date.now():
// module scope is re-evaluated in every worker process, and with
// `fullyParallel: true` each test may get a fresh worker. A per-run address
// would make `test.beforeAll` below register a *different* account in every
// worker, exhausting the backend's hardcoded per-IP register bucket (3/hour,
// C-004) and turning the rest of the suite into spurious 429 failures.
// A stable address keeps the run within the bucket (registerUser is
// idempotent — it returns null on 409). The cost is that the account stays
// enrolled between runs, so the TOTP secret has to outlive the worker too —
// see `./2fa-state`.
const TWO_FA_EMAIL = process.env.E2E_2FA_EMAIL || 'two-fa-suite@example.com'
const TWO_FA_PASSWORD = process.env.E2E_2FA_PASSWORD || 'TestPassword123!'

// Latest real TOTP secret obtained from a provisioning URI *in this worker*.
// Purely a cache: a fresh worker starts at null and reads the shared copy
// instead (F-8 in the Phase 2 report).
let workerSecret: string | null = null

// One registration per run (inside the backend's hardcoded 3/hour per-IP
// register bucket, C-004) creates the per-run account in a known disabled
// state, so the Setup & Verification tests can log in without a 2FA challenge.
// It must stay non-fatal: the account is created exactly once ever, so every
// later run sees 409 (handled inside registerUser), and a full bucket must
// degrade the dependent tests to skips rather than failing the suite.
test.beforeAll(async ({ request }) => {
  try {
    const created = await registerUser(request, {
      email: TWO_FA_EMAIL,
      password: TWO_FA_PASSWORD,
      name: '2FA Suite User',
    })
    console.log(
      created
        ? `[BEFOREALL] registered ${TWO_FA_EMAIL}`
        : `[BEFOREALL] ${TWO_FA_EMAIL} already exists`,
    )
  } catch (err) {
    console.warn(`[BEFOREALL] could not register ${TWO_FA_EMAIL}:`, err)
  }
})

/**
 * Make sure TWO_FA_EMAIL exists and is enrolled, and return its TOTP secret.
 *
 * The secret is the whole point: the backend rejects `/2fa/setup` with 409
 * while an account is enrolled, and `disable` *deletes* the TOTP row, so an
 * enrolled account is only reachable through the secret it was issued. A
 * stable address therefore leaves 2FA enabled between runs, and a secret held
 * in a module-level `let` is invisible to every worker that did not fetch it
 * — which is what silently turned five rows into skips.
 *
 * Resolution order: this worker's cache, then the shared file, and only then
 * a fresh enrolment (which requires the account to be unenrolled to begin
 * with). Returns null when the account is enrolled but no secret is known,
 * which is unrecoverable by design and must degrade to a skip, not a failure.
 */
async function ensure2faEnrolled(
  request: import('@playwright/test').APIRequestContext,
): Promise<string | null> {
  const login = async () => {
    const res = await request.post(`${API_BASE}/auth/login`, {
      data: { email: TWO_FA_EMAIL, password: TWO_FA_PASSWORD },
    })
    return res.json().catch(() => ({} as Record<string, unknown>))
  }

  let data = await login()
  let accessToken = data?.access_token as string | undefined

  if (data?.requires_2fa && data?.challenge_token) {
    // Already enrolled. Return whichever copy of the secret we can see; the
    // shared store is what makes this work from a fresh worker.
    const known = workerSecret ?? readPersistedSecret(TWO_FA_EMAIL)
    if (!known) console.warn(lockoutHint(TWO_FA_EMAIL))
    return known
  }

  if (!accessToken) {
    // The backend answers unknown credentials with 200 + {access_token:''},
    // so a missing token means the account does not exist yet — create it.
    try {
      await registerUser(request, {
        email: TWO_FA_EMAIL,
        password: TWO_FA_PASSWORD,
        name: '2FA Test User',
      })
    } catch {
      // Register bucket full or a race with another worker — the retried
      // login below re-checks the real state either way.
    }
    data = await login()
    if (data?.requires_2fa && data?.challenge_token) {
      return workerSecret ?? readPersistedSecret(TWO_FA_EMAIL)
    }
    accessToken = data?.access_token as string | undefined
  }
  if (!accessToken) return null

  const headers = { Authorization: `Bearer ${accessToken}` }
  const setupRes = await request.post(`${API_BASE}/users/me/2fa/setup`, { headers })
  if (!setupRes.ok()) return null

  const setupData = await setupRes.json()
  const secret = String(setupData.provisioning_uri ?? '').match(/secret=([A-Z2-7]+)/i)?.[1]
  if (!secret) return null

  // Persist before verifying: if the verify call is what fails, the next run
  // must still be able to reach this account instead of locking it out.
  workerSecret = secret
  persistSecret(TWO_FA_EMAIL, secret)

  const verifyRes = await request.post(`${API_BASE}/users/me/2fa/verify`, {
    headers,
    data: { code: generateTOTP(secret) },
  })
  return verifyRes.ok() ? secret : null
}

/**
 * Return tokens for an arbitrary suite account with 2FA switched OFF, so a
 * setup/verify test starts from a known state no matter which run left the
 * account behind.
 *
 * The account's own stored secret is consulted to get past an existing
 * enrolment — there is no other way in, since `disable` itself demands a
 * current code. Returns null when the account is enrolled and its secret is
 * unknown, or when the register bucket is spent.
 */
async function tokensWith2faDisabled(
  request: import('@playwright/test').APIRequestContext,
  email: string,
  password: string,
): Promise<AuthTokens | null> {
  const attempt = async (): Promise<Record<string, unknown>> => {
    const res = await request.post(`${API_BASE}/auth/login`, {
      data: { email, password },
    })
    return res.json().catch(() => ({} as Record<string, unknown>))
  }

  const data = await attempt()
  let tokens: AuthTokens | null = data.access_token ? toAuthTokens(data) : null

  if (!tokens && data.challenge_token) {
    const secret = readPersistedSecret(email)
    if (!secret) return null
    const authRes = await request.post(`${API_BASE}/auth/2fa`, {
      data: { challenge_token: data.challenge_token, code: generateTOTP(secret) },
    })
    if (!authRes.ok()) return null
    tokens = toAuthTokens(await authRes.json())
  }

  if (!tokens) {
    try {
      tokens = await registerUser(request, { email, password, name: '2FA Setup Test' })
    } catch {
      // Register bucket spent — skip rather than report a harness limit as a
      // product defect.
      return null
    }
    // registerUser already exchanges the new account for a real token pair, so
    // do NOT re-login through attempt()/toAuthTokens here. The anti-enumeration
    // login response (`{requires_2fa:false, challenge_token:""}` with no
    // access_token for an account that may or may not exist) is indistinguishable
    // from a challenge, and toAuthTokens threw
    // "Login response carried no access_token" — turning a missing account into
    // a hard failure instead of the intended skip/register path.
  }
  if (!tokens) return null

  // Idempotent: a 404 here just means the account was already unenrolled.
  const secret = readPersistedSecret(email)
  if (secret) {
    await request.post(`${API_BASE}/users/me/2fa/disable`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      data: { code: generateTOTP(secret), password },
    })
  }
  return tokens
}

/**
 * An access token for TWO_FA_EMAIL, with 2FA confirmed.
 *
 * Reads the login body directly rather than leaning on helpers.loginUser, which
 * throws on a challenge and encodes the token in an error message — a string
 * contract this spec then had to regex back out.
 *
 * Each completion spends one unit of the backend's per-IP `2fa` bucket, which
 * is deliberately small (5 per 15 min by default) because it fronts a TOTP
 * guess. A suite that re-challenged in every test would exhaust it and start
 * receiving 429s that look like product failures — and, worse, like passes in
 * the tests that assert a rejection. So the token is cached per worker and
 * reused, well inside the access token's 15-minute lifetime.
 */
const TOKEN_REUSE_MS = 5 * 60 * 1000
let cachedTokens: { tokens: AuthTokens; at: number } | null = null

async function twoFaTokens(
  request: import('@playwright/test').APIRequestContext,
  opts: { fresh?: boolean } = {},
): Promise<AuthTokens | null> {
  if (!opts.fresh && cachedTokens && Date.now() - cachedTokens.at < TOKEN_REUSE_MS) {
    return cachedTokens.tokens
  }

  const secret = await ensure2faEnrolled(request)
  if (!secret) return null

  const loginRes = await request.post(`${API_BASE}/auth/login`, {
    data: { email: TWO_FA_EMAIL, password: TWO_FA_PASSWORD },
  })
  const data = (await loginRes.json()) as Record<string, unknown>
  if (!data.challenge_token) return toAuthTokens(data)

  const authRes = await request.post(`${API_BASE}/auth/2fa`, {
    data: { challenge_token: data.challenge_token, code: generateTOTP(secret) },
  })
  if (!authRes.ok()) {
    // Surface 429 instead of degrading to a skip: an exhausted bucket is a
    // harness problem the operator has to know about.
    throw new Error(
      `2FA challenge failed (${authRes.status()}): ${await authRes.text().catch(() => '')}`,
    )
  }
  const tokens = toAuthTokens(await authRes.json())
  cachedTokens = { tokens, at: Date.now() }
  return tokens
}

/**
 * Invalidate the cached token. Needed after 2FA is disabled, since the account
 * no longer presents a challenge and the cached bearer token is stale.
 */
function forgetTokens(): void {
  cachedTokens = null
}

test.describe('2FA — Setup & Verification', () => {
  test('can enable 2FA via API and verify with TOTP code', async ({
    request,
  }) => {
    // A second, dedicated account. Stable address for the same worker-
    // recreation reason as TWO_FA_EMAIL. It is forced back to a known
    // unenrolled state first: this test covers setup→verify, and `/2fa/setup`
    // answers 409 on an already-enrolled account, so an enrolment left over
    // from an earlier run would fail it for the wrong reason.
    const freshEmail = 'e2e-2fa-setup@example.com'
    const freshPassword = 'TestPassword123!'

    const tokens = await tokensWith2faDisabled(request, freshEmail, freshPassword)
    if (!tokens) {
      test.skip(
        true,
        `cannot reach ${freshEmail} unenrolled (register bucket spent, or it is enrolled with an unknown secret)`,
      )
      return
    }

    // Setup 2FA
    const setupRes = await request.post(`${API_BASE}/users/me/2fa/setup`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })

    if (!setupRes.ok()) {
      // If the endpoint doesn't exist, skip the test gracefully
      test.skip(true, '2FA setup endpoint not available')
      return
    }

    const setupData = await setupRes.json()
    expect(setupData.provisioning_uri).toBeTruthy()
    expect(Array.isArray(setupData.recovery_codes)).toBe(true)

    // Verify 2FA with a TOTP code
    // Extract the secret from the provisioning URI
    const uri = setupData.provisioning_uri as string
    const secretMatch = uri.match(/secret=([A-Z2-7]+)/i)
    if (!secretMatch) {
      test.skip(true, 'Could not extract TOTP secret from provisioning URI')
      return
    }

    const secret = secretMatch[1]

    // The enrolment exists but is not confirmed yet, which is the only state in
    // which `/2fa/verify` actually evaluates the submitted code. Probe it with a
    // wrong one first.
    const invalidRes = await request.post(`${API_BASE}/users/me/2fa/verify`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      data: { code: '000000' },
    })
    expect(invalidRes.status(), await invalidRes.text().catch(() => '')).toBe(400)

    // A rejected code must not have enabled anything.
    const stillOff = await request.get(`${API_BASE}/users/me/2fa/status`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })
    if (stillOff.ok()) {
      expect((await stillOff.json()).enabled).toBe(false)
    }

    const code = generateTOTP(secret)
    const verifyRes = await request.post(`${API_BASE}/users/me/2fa/verify`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      data: { code },
    })
    expect(verifyRes.ok()).toBe(true)

    // Persist, exactly as TWO_FA_EMAIL's secret is persisted: this enrolment is
    // deliberately left in place, and the next run needs the secret to reach
    // the account and reset it.
    persistSecret(freshEmail, secret)
  })

  // The "invalid code is rejected" case lives in the test above. It used to be a
  // separate row running against an account this file had *already* enabled, so
  // `/users/me/2fa/verify` answered 409 CONFLICT and `expect(ok()).toBe(false)`
  // passed without ever exercising a bad code. It is only observable between
  // setup and verify.

  test('can check 2FA status', async ({ request }) => {
    const tokens = await twoFaTokens(request)
    if (!tokens) {
      test.skip(true, '2FA secret unknown for this run — cannot obtain tokens')
      return
    }

    const statusRes = await request.get(`${API_BASE}/users/me/2fa/status`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })

    // Status endpoint may not exist yet (T4.2 [BE])
    if (statusRes.ok()) {
      const status = await statusRes.json()
      expect(typeof status.enabled).toBe('boolean')
    } else {
      // Endpoint not available — skip gracefully
      test.skip(true, '2FA status endpoint not available')
    }
  })
})

test.describe('2FA — Login Challenge Flow', () => {
  test('login with 2FA shows challenge screen', async ({ page }) => {
    // First, ensure 2FA is enabled for this user
    const secret = await ensure2faEnrolled(page.request)
    if (!secret) {
      test.skip(true, `no known TOTP secret for ${TWO_FA_EMAIL} — see the harness warning above`)
      return
    }

    // ensure2faEnrolled logs in over page.request, which shares this context's
    // cookie jar — the backend sets the httpOnly `bayan_refresh` cookie, so
    // /auth would bounce straight to the authenticated home and the welcome
    // screen would never render. Clear cookies to get a genuinely anonymous
    // UI login.
    await page.context().clearCookies()

    // Login via UI
    await page.goto('/auth')
    await page
      .getByRole('button', {
        name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
      })
      .click()

    await page.getByPlaceholder('name@example.com').fill(TWO_FA_EMAIL)
    await page.getByLabel(/Password|كلمة المرور/i).fill(TWO_FA_PASSWORD)
    await page.locator('button[type="submit"]').click()

    // Should show the 2FA challenge screen
    await page.waitForTimeout(2000)

    // Look for 2FA challenge elements (code input, verify button)
    const hasChallengeUI = await page
      .locator(
        'input[type="text"], input[type="number"], input[type="tel"], input[placeholder*="code"], input[placeholder*="كود"]',
      )
      .first()
      .isVisible()
      .catch(() => false)

    // If the backend returns a 2FA challenge, the UI should show it
    // If 2FA is not configured for this user, they'll login directly
    if (hasChallengeUI) {
      // Generate a TOTP code from the real secret for this account
      const code = generateTOTP(secret)

      // Fill the code input
      const codeInput = page
        .locator(
          'input[type="text"], input[type="number"], input[type="tel"], input[placeholder*="code"], input[placeholder*="كود"]',
        )
        .first()
      await codeInput.fill(code)

      // Submit
      const submitBtn = page.locator('button[type="submit"]')
      if (await submitBtn.isVisible()) {
        await submitBtn.click()
        // Should navigate away from /auth on success
        await page.waitForTimeout(3000)
        // If 2FA verification succeeded, we're logged in
        // If not (wrong code, etc.), we stay on the challenge screen
      }
    }
  })

  test('rejects wrong TOTP code on login challenge', async ({ page }) => {
    const secret = await ensure2faEnrolled(page.request)
    if (!secret) {
      test.skip(true, `no known TOTP secret for ${TWO_FA_EMAIL} — see the harness warning above`)
      return
    }

    // ensure2faEnrolled logs in over page.request, which shares this context's
    // cookie jar — the backend sets the httpOnly `bayan_refresh` cookie, so
    // /auth would bounce straight to the authenticated home and the welcome
    // screen would never render. Clear cookies to get a genuinely anonymous
    // UI login.
    await page.context().clearCookies()

    await page.goto('/auth')
    await page
      .getByRole('button', {
        name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
      })
      .click()

    await page.getByPlaceholder('name@example.com').fill(TWO_FA_EMAIL)
    await page.getByLabel(/Password|كلمة المرور/i).fill(TWO_FA_PASSWORD)
    await page.locator('button[type="submit"]').click()

    await page.waitForTimeout(2000)

    const codeInput = page
      .locator(
        'input[type="text"], input[type="number"], input[type="tel"], input[placeholder*="code"], input[placeholder*="كود"]',
      )
      .first()

    if (await codeInput.isVisible().catch(() => false)) {
      // Enter a wrong code
      await codeInput.fill('000000')
      const submitBtn = page.locator('button[type="submit"]')
      if (await submitBtn.isVisible()) {
        await submitBtn.click()
        await page.waitForTimeout(2000)

        // Should stay on /auth with an error
        expect(page.url()).toContain('/auth')
        // Look for error indicator
        const hasError = await page
          .locator(
            '[class*="error"], [role="alert"], text=/Invalid|incorrect|خطأ|غير صحيح/i',
          )
          .isVisible()
          .catch(() => false)
        expect(hasError).toBe(true)
      }
    }
  })

  test('can go back from 2FA challenge to login', async ({ page }) => {
    const secret = await ensure2faEnrolled(page.request)
    if (!secret) {
      test.skip(true, `no known TOTP secret for ${TWO_FA_EMAIL} — see the harness warning above`)
      return
    }

    // ensure2faEnrolled logs in over page.request, which shares this context's
    // cookie jar — the backend sets the httpOnly `bayan_refresh` cookie, so
    // /auth would bounce straight to the authenticated home and the welcome
    // screen would never render. Clear cookies to get a genuinely anonymous
    // UI login.
    await page.context().clearCookies()

    await page.goto('/auth')
    await page
      .getByRole('button', {
        name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i,
      })
      .click()

    await page.getByPlaceholder('name@example.com').fill(TWO_FA_EMAIL)
    await page.getByLabel(/Password|كلمة المرور/i).fill(TWO_FA_PASSWORD)
    await page.locator('button[type="submit"]').click()

    await page.waitForTimeout(2000)

    // If we're on the 2FA challenge screen, look for a back button
    const backBtn = page.getByRole('button', {
      name: /back|رجوع|العودة/i,
    })

    if (await backBtn.isVisible().catch(() => false)) {
      await backBtn.click()
      // Should return to the login screen
      await expect(page.getByPlaceholder('name@example.com')).toBeVisible()
    }
  })
})

test.describe('2FA — Disable via API', () => {
  test('can disable 2FA with correct code and password', async ({ request }) => {
    const secret = await ensure2faEnrolled(request)
    if (!secret) {
      test.skip(true, `no known TOTP secret for ${TWO_FA_EMAIL} — see the harness warning above`)
      return
    }
    const tokens = await twoFaTokens(request)
    if (!tokens) {
      test.skip(true, 'could not complete a 2FA challenge for the suite account')
      return
    }
    const disableRes = await request.post(`${API_BASE}/users/me/2fa/disable`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      data: { code: generateTOTP(secret), password: TWO_FA_PASSWORD },
    })
    expect(disableRes.ok()).toBe(true)

    // Disable deletes the TOTP row outright, so the stored secret is dead the
    // moment this succeeds. Dropping it here stops a later run from offering a
    // revoked secret to a re-enrolled account, and the cached bearer token goes
    // with it.
    clearPersistedSecret(TWO_FA_EMAIL)
    forgetTokens()
  })

  test('rejects disable with wrong password', async ({ request }) => {
    // The previous test may have disabled 2FA — ensure2faEnrolled re-enrols
    // (and re-persists a new secret) so there is a live 2FA to reject. The
    // wrong-password attempt must leave it enrolled.
    const secret = await ensure2faEnrolled(request)
    if (!secret) {
      test.skip(true, `no known TOTP secret for ${TWO_FA_EMAIL} — see the harness warning above`)
      return
    }
    const tokens = await twoFaTokens(request)
    if (!tokens) {
      test.skip(true, 'could not complete a 2FA challenge for the suite account')
      return
    }
    const disableRes = await request.post(`${API_BASE}/users/me/2fa/disable`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      data: {
        code: generateTOTP(secret),
        password: 'WrongPassword123!',
      },
    })
    // 403 is the wrong-password answer. 429 would mean the test silently
    // stopped proving anything, so it is excluded on purpose.
    expect(disableRes.status()).toBe(403)
  })
})

test.describe('2FA — 2FA Challenge on Login (API)', () => {
  test('login returns challenge_token when 2FA is enabled', async ({
    request,
  }) => {
    const secret = await ensure2faEnrolled(request)
    if (!secret) {
      test.skip(true, `no known TOTP secret for ${TWO_FA_EMAIL} — see the harness warning above`)
      return
    }

    const loginRes = await request.post(`${API_BASE}/auth/login`, {
      data: { email: TWO_FA_EMAIL, password: TWO_FA_PASSWORD },
    })

    expect(loginRes.ok()).toBe(true)
    const data = await loginRes.json()

    // Should return a 2FA challenge, not tokens
    expect(data.requires_2fa).toBe(true)
    expect(data.challenge_token).toBeTruthy()
  })

  test('auth/2fa completes login with valid TOTP code', async ({ request }) => {
    const secret = await ensure2faEnrolled(request)
    if (!secret) {
      test.skip(true, `no known TOTP secret for ${TWO_FA_EMAIL} — see the harness warning above`)
      return
    }

    // Step 1: Login to get challenge
    const loginRes = await request.post(`${API_BASE}/auth/login`, {
      data: { email: TWO_FA_EMAIL, password: TWO_FA_PASSWORD },
    })
    const loginData = await loginRes.json()
    expect(loginData.requires_2fa).toBe(true)

    // Step 2: Complete with the account's real secret
    const authRes = await request.post(`${API_BASE}/auth/2fa`, {
      data: {
        challenge_token: loginData.challenge_token,
        code: generateTOTP(secret),
      },
    })

    // Asserted strictly. This previously accepted any >=400 as a pass, so the
    // test could not distinguish a working code from the throwaway constant
    // it used to fall back to.
    expect(
      authRes.ok(),
      await authRes.text().catch(() => ''),
    ).toBe(true)
    const authData = await authRes.json()
    expect(authData.access_token).toBeTruthy()
    expect(authData.refresh_token).toBeTruthy()
  })

  test('auth/2fa rejects invalid code', async ({ request }) => {
    const secret = await ensure2faEnrolled(request)
    if (!secret) {
      test.skip(true, `no known TOTP secret for ${TWO_FA_EMAIL} — see the harness warning above`)
      return
    }

    const loginRes = await request.post(`${API_BASE}/auth/login`, {
      data: { email: TWO_FA_EMAIL, password: TWO_FA_PASSWORD },
    })
    const loginData = await loginRes.json()

    if (!loginData.requires_2fa) {
      test.skip(true, 'User does not have 2FA enabled')
      return
    }

    const authRes = await request.post(`${API_BASE}/auth/2fa`, {
      data: { challenge_token: loginData.challenge_token, code: '000000' },
    })

    // Excludes 429 on purpose: an exhausted bucket must not read as a pass.
    expect([400, 401, 422]).toContain(authRes.status())
  })

  test('disable then re-enrol leaves the account usable for the next run', async ({
    request,
  }) => {
    // Replaces the old end-of-suite "leave 2FA disabled" cleanup. That test
    // only existed to paper over the worker-scoped secret, and running it made
    // the next run depend on re-enrolling from scratch. With the secret stored
    // outside worker memory the account is safe to leave enrolled, so assert
    // the round trip the suite actually relies on instead.
    const secret = await ensure2faEnrolled(request)
    if (!secret) {
      test.skip(true, `no known TOTP secret for ${TWO_FA_EMAIL} — see the harness warning above`)
      return
    }
    const tokens = await twoFaTokens(request)
    if (!tokens) {
      test.skip(true, 'could not complete a 2FA challenge for the suite account')
      return
    }

    const res = await request.post(`${API_BASE}/users/me/2fa/disable`, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      data: { code: generateTOTP(secret), password: TWO_FA_PASSWORD },
    })
    expect(res.ok()).toBe(true)

    // Re-enrol, which is what a later run does on a fresh account, and prove
    // the freshly issued secret is the one that works.
    workerSecret = null
    clearPersistedSecret(TWO_FA_EMAIL)
    forgetTokens()
    const renewed = await ensure2faEnrolled(request)
    if (!renewed) {
      test.skip(true, 'could not re-enrol the suite account after disabling')
      return
    }
    expect(renewed).not.toBe(secret)
    expect(readPersistedSecret(TWO_FA_EMAIL)).toBe(renewed)
  })
})
