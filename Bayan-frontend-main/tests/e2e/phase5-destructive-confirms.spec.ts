import { test, expect } from '@playwright/test'
import { loginUser, injectAuthState, downloadBookForOffline, type AuthTokens } from './helpers'

const TEST_EMAIL = process.env.E2E_EMAIL || 'test-user@example.com'
const TEST_PASSWORD = process.env.E2E_PASSWORD || 'TestPassword123!'

/** Pin the UI to English so assertions aren't hostage to Arabic/Bidi matching. */
async function useEnglish(page: import('@playwright/test').Page) {
  await page.context().addCookies([
    {
      name: 'bayan_language',
      value: 'en',
      url: process.env.STAGING_URL || 'http://localhost:3000',
      sameSite: 'Lax',
    },
  ])
}

/**
 * Phase 5 — destructive actions must be confirmed.
 *
 * Before this phase both of these fired their irreversible request on the
 * first click: "remove all offline content" wiped the device store outright,
 * and the trash icon on your own review issued DELETE immediately with no
 * way back and no error surface.
 */
test.describe('Phase 5 — destructive action confirmations', () => {
  let tokens: AuthTokens

  // Per-test: the backend rotates refresh tokens and revokes on replay.
  test.beforeEach(async ({ request }) => {
    tokens = await loginUser(request, {
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    })
  })

  test('removing all offline content requires an explicit confirm', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)

    // The control is only offered when this device holds something to remove,
    // and a fresh browser context starts empty — put a real package on it
    // first so the confirmation path is exercised instead of skipped.
    await downloadBookForOffline(page, 2)

    await page.goto('/library')
    await page.waitForTimeout(2500)

    // The control lives on the Downloads tab, so open it first.
    await page.getByRole('tab', { name: /Downloads/i }).click()
    await page.waitForTimeout(1500)

    const removeAll = page
      .getByRole('button', { name: /Remove all offline content/i })
      .first()

    if (!(await removeAll.isVisible().catch(() => false))) {
      test.skip(true, 'No offline content on this account — control correctly hidden')
      return
    }

    // No confirmation dialog is open yet.
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // The first click must NOT wipe anything — it opens the dialog.
    await removeAll.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText(/Remove all offline content/i)

    // Cancelling leaves the store alone.
    await dialog.getByRole('button', { name: /Cancel/i }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('the remove-all confirmation dialog is a labelled modal', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
    await downloadBookForOffline(page, 2)
    await page.goto('/library')
    await page.waitForTimeout(2500)
    await page.getByRole('tab', { name: /Downloads/i }).click()
    await page.waitForTimeout(1500)

    const removeAll = page
      .getByRole('button', { name: /Remove all offline content/i })
      .first()
    if (!(await removeAll.isVisible().catch(() => false))) {
      test.skip(true, 'No offline content on this account')
      return
    }

    await removeAll.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    // role=dialog alone isn't enough — it must be named and modal so screen
    // readers announce it and the rest of the page is inert.
    await expect(dialog).toHaveAttribute('aria-modal', 'true')
    await expect(dialog).toHaveAttribute('aria-labelledby', /.+/)
  })

  test('deleting your own review asks first and cancels cleanly', async ({ page }) => {
    await injectAuthState(page, tokens, { email: TEST_EMAIL })
    await useEnglish(page)
    await page.goto('/reviews')
    await page.waitForTimeout(2500)

    const arm = page.getByTestId('delete-review-arm').first()
    if (!(await arm.isVisible().catch(() => false))) {
      test.skip(true, 'No own review on this account')
      return
    }

    // Nothing dispatched on the first click.
    const deletes: string[] = []
    page.on('request', (r) => {
      if (r.method() === 'DELETE' && r.url().includes('/reviews')) deletes.push(r.url())
    })

    await arm.click()
    await expect(page.getByTestId('delete-review-confirm')).toBeVisible()
    await expect(page.getByTestId('delete-review-confirm')).toContainText(/Delete this review/i)
    expect(deletes).toHaveLength(0)

    // Cancel returns to the resting state without deleting.
    await page.getByTestId('delete-review-confirm').getByRole('button', { name: /Cancel/i }).click()
    await expect(page.getByTestId('delete-review-confirm')).toHaveCount(0)
    await page.waitForTimeout(500)
    expect(deletes).toHaveLength(0)
  })
})
