import { test, expect } from '@playwright/test'

test.describe('Library Management', () => {
  test('library page redirects to auth when not authenticated', async ({ page }) => {
    await page.goto('/library')
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
  })

  test('libraries tab redirects to auth', async ({ page }) => {
    await page.goto('/library')
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
  })

  test('view toggle redirects to auth', async ({ page }) => {
    await page.goto('/library')
    await expect(page).toHaveURL(/auth/, { timeout: 10_000 })
  })
})
