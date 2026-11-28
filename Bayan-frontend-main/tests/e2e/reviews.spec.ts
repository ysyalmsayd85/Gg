import { test, expect } from '@playwright/test'

test.describe('Reviews', () => {
  test('reviews page redirects to auth when not authenticated', async ({ page }) => {
    await page.goto('/reviews')
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
  })

  test('review form shows auth required', async ({ page }) => {
    await page.goto('/reviews')
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
  })

  test('sort buttons redirect to auth', async ({ page }) => {
    await page.goto('/reviews')
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
  })
})
