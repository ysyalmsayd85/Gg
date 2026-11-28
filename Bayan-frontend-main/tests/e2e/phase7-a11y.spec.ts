/**
 * Phase 7 — Billing & Admin Console: destructive-action gating and axe sweep.
 *
 * `admin.spec.ts` only covers the unauthenticated redirect, so nothing
 * exercised the admin console *as an admin*. This spec drives the real console
 * with a real super-admin session, and covers the two destructive paths that
 * Phase 7 had to fix:
 *
 *   - D2: deleting an ingestion job must be confirmed, and the confirmation
 *        must name the file.
 *   - D1: the per-row role "+" control must open an explicit picker and must
 *        never assign a role on its own.
 *
 * It also scans /billing and /admin with axe, which nothing had done for either
 * route.
 *
 * Credentials: E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD must name an account
 * holding the super_admin role. Tests that need an admin skip themselves with a
 * loud annotation when the account is absent, so the file never passes
 * vacuously on a machine without one.
 */
import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { loginUser, injectAuthState, waitForAnimationsToSettle, type AuthTokens } from './helpers'

const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'e2e-admin@example.com'
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'TestPassword123!'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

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

function serious(results: {
  violations: Array<{ id: string; impact?: string | null; description: string; nodes: unknown[] }>
}) {
  return results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
}

function describe(results: { violations: Array<{ id: string; impact?: string | null; description: string; nodes: unknown[] }> }) {
  return serious(results)
    .map((v) => `${v.id} [${v.impact}] ${v.description} (${v.nodes.length} nodes)`)
    .join('\n')
}

const API = () => process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'

/** Poll the ingest-jobs list until a job named `filename` shows up.
 *
 * The admin list endpoint is rate-limited (429), and the tab reports that as an
 * inline "Failed To Load Jobs" alert with a Retry button rather than as an empty
 * table, so retry that instead of reloading the page in a tight loop. */
/**
 * The suite runs ar-SA, so the row controls carry translated accessible names:
 * `admin.delete_job_named` is "حذف {{name}}" and `admin.retry_job_named` is
 * "إعادة محاولة {{name}}". Matching the English strings alone never resolved.
 */
function deleteRowName(filename: string): RegExp {
  const escaped = filename.replace('.', '\\.')
  return new RegExp(`delete ${escaped}|حذف ${escaped}`, 'i')
}

const RETRY_ROW = /^retry$|^إعادة محاولة/i

async function openTabUntilRowVisible(page: import('@playwright/test').Page, filename: string) {
  const del = page.getByRole('button', { name: deleteRowName(filename) }).first()
  for (let attempt = 0; attempt < 8; attempt++) {
    if (await del.isVisible().catch(() => false)) return del
    const retry = page.getByRole('button', { name: RETRY_ROW }).first()
    if (await retry.isVisible().catch(() => false)) {
      await retry.click()
    }
    await page.waitForTimeout(2000)
  }
  return del
}

/**
 * Create a fresh ingestion job and return its filename.
 *
 * Always seeds rather than reusing a leftover job: the test deletes the job it
 * uses, so reusing one makes the second run of the suite find nothing and fail.
 * The `/admin/*` limiter also has to be respected, so the create backs off on
 * 429 instead of failing the run.
 */
async function seedIngestJob(page: Page, accessToken: string): Promise<string> {
  const headers = { Authorization: `Bearer ${accessToken}` }
  const filename = `phase7-delete-${Date.now()}.txt`
  for (let attempt = 1; attempt <= 6; attempt++) {
    // IngestItemIn takes `filename`; the response echoes it back as
    // `original_filename`, which is what the row's delete control is named.
    const res = await page.request.post(`${API()}/admin/books/ingest`, {
      headers,
      data: { items: [{ object_key: `e2e/${filename}`, filename }] },
    })
    if (res.ok()) return filename
    if (res.status() !== 429) {
      throw new Error(`could not seed an ingest job (HTTP ${res.status()}): ${await res.text()}`)
    }
    await page.waitForTimeout(3000 * attempt)
  }
  throw new Error('could not seed an ingest job: /admin/books/ingest stayed rate-limited')
}

test.describe('Phase 7 — billing', () => {
  // Serial, not parallel: every test below logs in as the same fixture account
  // and the backend rotates refresh tokens on replay, so two concurrent logins
  // revoke each other and the loser is bounced to /auth. Same reason
  // phase5-content-surfaces.spec.ts pins its mode.
  test.describe.configure({ mode: 'serial' })

  test.beforeEach(async ({ page }) => {
    await useEnglish(page)
  })

  test('/billing renders its plans and history tabs for a signed-in user', async ({ page }) => {
    const tokens = await loginUser(page.request, {
      email: process.env.E2E_EMAIL || 'test-user@example.com',
      password: process.env.E2E_PASSWORD || 'TestPassword123!',
    })
    await injectAuthState(page, tokens)

    await page.goto('/billing', { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await expect(page).not.toHaveURL(/\/auth/)

    // Both tabs are reachable and the plans tab is the landing view.
    await expect(page.getByRole('tab', { name: /plans|الخطط/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: /history|سجل/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /current plan|الخطة الحالية/i }).first()).toBeVisible()
  })

  test('/billing has no serious axe violations', async ({ page }) => {
    const tokens = await loginUser(page.request, {
      email: process.env.E2E_EMAIL || 'test-user@example.com',
      password: process.env.E2E_PASSWORD || 'TestPassword123!',
    })
    await injectAuthState(page, tokens)
    await page.goto('/billing', { waitUntil: 'domcontentloaded', timeout: 45_000 })
    // Let the tier/plan requests settle so the real cards (not skeletons) are
    // what gets scanned.
    await expect(page.getByRole('tab', { name: /plans|الخطط/i })).toBeVisible()
    await page.waitForTimeout(2500)

    await waitForAnimationsToSettle(page)
    const results = await new AxeBuilder({ page }).withTags(TAGS).analyze()
    expect(describe(results)).toBe('')
  })

  test('the downgrade confirmation is a named modal dialog', async ({ page }) => {
    const tokens = await loginUser(page.request, {
      email: process.env.E2E_EMAIL || 'test-user@example.com',
      password: process.env.E2E_PASSWORD || 'TestPassword123!',
    })
    await injectAuthState(page, tokens)
    await page.goto('/billing', { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await page.waitForTimeout(2500)

    // A downgrade is only offered from a paid tier, so the state has to be one.
    // Skip rather than assert nothing: the fixture user's tier is not ours to
    // assume, and a false pass here would hide a broken confirm path.
    const downgrade = page.getByRole('button', { name: /downgrade|تخفيض/i })
    if ((await downgrade.count()) === 0) {
      test.skip(true, 'test user is on a tier with no lower plan; no downgrade control exists')
    }

    await downgrade.first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    // Accessible name + description, so the consequence is announced.
    await expect(dialog.getByRole('heading')).toBeVisible()
    await expect(page.getByRole('button', { name: /cancel|إلغاء/i }).first()).toBeVisible()
  })
})

test.describe('Phase 7 — admin console', () => {
  // Same refresh-token replay constraint as the billing block above.
  test.describe.configure({ mode: 'serial' })

  let tokens: AuthTokens | null = null
  let adminAvailable = false

  test.beforeEach(async ({ page }) => {
    await useEnglish(page)
    // Fresh tokens per test: a previous test's refresh token is spent.
    try {
      tokens = await loginUser(page.request, {
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
      })
      adminAvailable = true
    } catch {
      tokens = null
      adminAvailable = false
    }
  })

  test('a signed-in non-admin is refused the console', async ({ page }) => {
    const userTokens = await loginUser(page.request, {
      email: process.env.E2E_EMAIL || 'test-user@example.com',
      password: process.env.E2E_PASSWORD || 'TestPassword123!',
    })
    await injectAuthState(page, userTokens)
    await page.goto('/admin', { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await page.waitForTimeout(3000)

    // The console must not render its tab grid for a non-admin: no tablist, no
    // tab panels, and the lockout screen is shown instead. (Asserting on a
    // `data-testid` that no component renders would pass vacuously.)
    await expect(page.getByRole('tablist')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: /unauthorized|غير مصرح/i }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /back to home|العودة للصفحة الرئيسية/i }).first()).toBeVisible()
  })

  test('/admin renders its tab set for a super-admin', async ({ page }) => {
    test.skip(!adminAvailable, `no admin account at ${ADMIN_EMAIL}; provision one to run the console specs`)
    await injectAuthState(page, tokens!)
    await page.goto('/admin', { waitUntil: 'domcontentloaded', timeout: 45_000 })

    await expect(page.getByRole('tablist')).toBeVisible({ timeout: 20_000 })
    // A representative slice of the 23 tabs; the rest are covered by the
    // per-tab component suites.
    for (const label of [/overview|نظرة عامة/i, /^users$|المستخدمين/i, /bulk upload|الرفع/i]) {
      await expect(page.getByRole('tab', { name: label }).first()).toBeVisible()
    }
  })

  test('/admin has no serious axe violations', async ({ page }) => {
    test.skip(!adminAvailable, `no admin account at ${ADMIN_EMAIL}`)
    await injectAuthState(page, tokens!)
    await page.goto('/admin', { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await expect(page.getByRole('tablist')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(3000)

    const results = await new AxeBuilder({ page }).withTags(TAGS).analyze()
    expect(describe(results)).toBe('')
  })

  // D1: nothing may be granted without an explicit role choice. Before the fix
  // the per-row "+" assigned roleOptions[0] — super_admin — on click, with no
  // dialog and no choice, and the quick-assign row defaulted to nothing at all.
  test('no role can be granted without an explicit choice', async ({ page }) => {
    test.skip(!adminAvailable, `no admin account at ${ADMIN_EMAIL}`)
    await injectAuthState(page, tokens!)
    await page.goto('/admin', { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await expect(page.getByRole('tablist')).toBeVisible({ timeout: 20_000 })

    await page.getByRole('tab', { name: /^roles$|الأدوار/i }).first().click()
    const roleSelect = page.getByRole('combobox', { name: /select a role/i })
    await expect(roleSelect).toBeVisible({ timeout: 20_000 })

    // Nothing is preselected, so the quick-assign submit stays inert.
    await expect(roleSelect).toHaveValue('')
    await expect(page.getByRole('button', { name: /^assign$/i })).toBeDisabled()

    // The per-row "Add a role to <name>" control opens a picker that also starts
    // unselected. Asserted only when the user table rendered rows; the
    // quick-assign assertions above already cover "no implicit grant".
    const addRole = page.getByRole('button', { name: /add a role to/i }).first()
    if (await addRole.count()) {
      await addRole.click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      await expect(dialog.getByRole('heading')).toHaveText(/choose a role to assign/i)
      await expect(dialog.getByRole('combobox', { name: /select a role/i })).toHaveValue('')
      await expect(dialog.getByRole('button', { name: /^assign$/i })).toBeDisabled()

      // Choosing a role is what enables the grant.
      await dialog.getByRole('combobox', { name: /select a role/i }).selectOption({ index: 1 })
      await expect(dialog.getByRole('button', { name: /^assign$/i })).toBeEnabled()
      // Dismissing grants nothing.
      await dialog.getByRole('button', { name: /cancel|إلغاء/i }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  })

  // D2: an irreversible delete must be confirmed, must name the file, and
  // cancelling must not delete. Runs against a real job rather than skipping on
  // an empty table.
  test('deleting an ingestion job asks first and names the file', async ({ page }) => {
    test.skip(!adminAvailable, `no admin account at ${ADMIN_EMAIL}`)
    // seedIngestJob deliberately retries a 429 with escalating backoff, totalling
    // ~63s, because /admin/books/ingest sits behind ADMIN_RATE_LIMIT_SENSITIVE_
    // ATTEMPTS (5 per 60s per IP). At the default 30s test timeout the retry
    // budget always ran out mid-window and the test failed on the rate limit
    // rather than on the delete confirmation it exists to verify.
    test.setTimeout(150_000)

    const filename = await seedIngestJob(page, tokens!.access_token)

    await injectAuthState(page, tokens!)
    await page.goto('/admin', { waitUntil: 'domcontentloaded', timeout: 45_000 })
    await expect(page.getByRole('tablist')).toBeVisible({ timeout: 20_000 })

    await page.getByRole('tab', { name: /ingest jobs|مهام الابتلاع/i }).first().click()
    const del = await openTabUntilRowVisible(page, filename)
    await expect(del).toBeVisible({ timeout: 30_000 })

    await del.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    // admin.confirm_delete_job_title — "هل تريد حذف مهمة الإدخال هذه؟" under ar-SA.
    await expect(dialog.getByRole('heading')).toHaveText(/delete this ingestion job|هل تريد حذف مهمة الإدخال هذه/i)
    // Names the file and says the removal is permanent.
    await expect(dialog.getByText(filename)).toBeVisible()
    await expect(dialog.getByText(/cannot be undone|لا يمكن التراجع/i)).toBeVisible()

    // Cancelling must leave the row in place.
    await dialog.getByRole('button', { name: /cancel|إلغاء/i }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name: deleteRowName(filename) })).toHaveCount(1)

    // Confirming removes it.
    await page.getByRole('button', { name: new RegExp(`delete ${filename.replace('.', '\\.')}`, 'i') }).first().click()
    await page.getByRole('dialog').getByRole('button', { name: /^(delete job|confirm|delete)$/i }).first().click()
    await expect(page.getByRole('button', { name: new RegExp(`delete ${filename.replace('.', '\\.')}`, 'i') })).toHaveCount(0, { timeout: 20_000 })
  })
})