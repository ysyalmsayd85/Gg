/**
 * Playwright global setup — runs once before all tests.
 *
 * When STAGING_URL is set, this verifies the staging backend is reachable
 * and optionally seeds test accounts via the API.
 */
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'

/**
 * Drop the local Redis rate-limit buckets before a run.
 *
 * Every spec signs in through `loginUser`, and the login limiter is keyed per IP
 * with a 15-minute window. Since the whole suite comes from 127.0.0.1, a few
 * consecutive runs exhaust the bucket and every later login returns 429 — so a
 * previously green suite fails with "Login failed (429)" for no code reason.
 *
 * Only touches a local Redis; never runs against staging.
 */
async function clearLocalRateLimits() {
  if (process.env.STAGING_URL || process.env.E2E_SKIP_RATE_LIMIT_RESET) return
  const container = process.env.E2E_REDIS_CONTAINER
  if (!container) return
  try {
    const keys = execFileSync('docker', ['exec', container, 'redis-cli', '--scan', '--pattern', 'ratelimit:*'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .split('\n')
      .filter(Boolean)
    for (const key of keys) {
      execFileSync('docker', ['exec', container, 'redis-cli', 'del', key], { stdio: 'ignore' })
    }
    if (keys.length) console.log(`[global-setup] Cleared ${keys.length} rate-limit keys`)
  } catch {
    // No local Redis or no docker: the run may still be fine, so say so and
    // continue rather than failing the suite here.
    console.warn('[global-setup] Could not clear local rate limits (no Redis access)')
  }
}

async function globalSetup() {
  await clearLocalRateLimits()

  const stagingUrl = process.env.STAGING_URL
  if (!stagingUrl) return

  const apiBase = `${stagingUrl}/api/v1`
  const browser = await chromium.launch()
  const context = await browser.newContext()
  const page = await context.newPage()

  // Verify staging backend is reachable
  try {
    const res = await page.goto(`${stagingUrl}/discover`, {
      timeout: 30_000,
      waitUntil: 'domcontentloaded',
    })
    if (!res?.ok()) {
      console.warn(
        `[global-setup] Staging frontend returned ${res?.status()} — tests may fail`,
      )
    }
  } catch (err) {
    console.error(
      `[global-setup] Cannot reach staging at ${stagingUrl}:`,
      err,
    )
  }

  // Verify API backend is reachable
  try {
    const apiRes = await page.request.get(`${apiBase}/categories`, {
      timeout: 15_000,
    })
    console.log(
      `[global-setup] API health check: ${apiRes.status()} (${apiBase})`,
    )
  } catch {
    console.warn(
      `[global-setup] API at ${apiBase} not reachable — authenticated tests will fail`,
    )
  }

  // Seed the primary test user if E2E_EMAIL/E2E_PASSWORD are set
  const email = process.env.E2E_EMAIL
  const password = process.env.E2E_PASSWORD
  const name = process.env.E2E_USER_NAME || 'Test User'

  if (email && password) {
    try {
      const registerRes = await page.request.post(`${apiBase}/auth/register`, {
        data: { email, password, name, tenant_name: 'e2e-test' },
      })
      if (registerRes.ok()) {
        console.log(`[global-setup] Test user ${email} registered`)
      } else {
        // 409 = already exists, which is fine
        const status = registerRes.status()
        if (status !== 409) {
          console.warn(
            `[global-setup] Register returned ${status} for ${email}`,
          )
        }
      }
    } catch {
      console.warn(`[global-setup] Could not register test user ${email}`)
    }
  }

  await context.close()
  await browser.close()
}

export default globalSetup
