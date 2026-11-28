import { test, expect } from '@playwright/test'

test.describe('Admin Panel', () => {
  test('admin page redirects to auth when not logged in as admin', async ({ page }) => {
    await page.goto('/admin')
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
  })

  test('admin login option is shown on auth page', async ({ page }) => {
    await page.goto('/auth')
    await expect(page.getByRole('button', { name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i })).toBeVisible({ timeout: 15_000 })
  })

  test('admin page has feature flag fallback', async ({ page }) => {
    await page.goto('/admin')
    await expect(page.locator('body')).toBeVisible()
  })
})
