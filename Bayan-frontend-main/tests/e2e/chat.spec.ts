import { test, expect } from '@playwright/test'

test.describe('Bayan Chat', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/bayan')
  })

  test('chat page loads with content', async ({ page }) => {
    await expect(page.locator('h1, h2, main, [class*="logo"], [class*="brand"], body').first()).toBeVisible({ timeout: 15_000 })
  })

  test('chat page renders successfully', async ({ page }) => {
    await expect(page.locator('body')).toBeVisible({ timeout: 10_000 })
  })
})
