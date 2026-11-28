import { test, expect } from '@playwright/test'

test.describe('Profile & Settings', () => {
  test('profile page redirects to auth when not authenticated', async ({ page }) => {
    await page.goto('/profile')
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
  })

  test('profile page has login options on auth page', async ({ page }) => {
    await page.goto('/profile')
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
    await expect(page.getByRole('button', { name: /Continue with Email|المتابعة باستخدام البريد الإلكتروني/i })).toBeVisible({ timeout: 10_000 })
  })
})
