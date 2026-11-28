import { test, expect, type Page } from '@playwright/test'

// The app is cookie-first for locale (middleware.ts writes `bayan_language` and
// the client store honours the cookie before localStorage), so seed the cookie
// rather than localStorage for the SSR dir to be correct on first paint.
async function seedLanguage(page: Page, code: string): Promise<void> {
  await page.context().addCookies([
    { name: 'bayan_language', value: code, url: 'http://localhost:3000', sameSite: 'Lax' },
  ])
}

test.describe('RTL Switching', () => {
  test('Arabic locale renders with RTL direction', async ({ page }) => {
    await seedLanguage(page, 'ar')
    await page.goto('/')
    const dir = await page.locator('html').getAttribute('dir')
    expect(dir).toBe('rtl')
  })

  test('English locale renders with LTR direction', async ({ page }) => {
    await seedLanguage(page, 'en')
    await page.goto('/')
    const dir = await page.locator('html').getAttribute('dir')
    expect(dir).toBe('ltr')
  })

  test('language switcher is visible on auth page', async ({ page }) => {
    await page.goto('/auth')
    const langBtn = page.locator('button:has-text("English"), button:has-text("العربية"), select, [class*="globe"], [class*="language"]').first()
    await expect(langBtn).toBeVisible({ timeout: 15_000 })
  })

  test('language switcher opens language menu', async ({ page }) => {
    await page.goto('/auth')
    const langBtn = page.locator('button:has-text("English"), button:has-text("العربية"), select, [class*="globe"]').first()
    await expect(langBtn).toBeVisible({ timeout: 15_000 })
    await langBtn.click()
    const menu = page.locator('[role="listbox"], ul, select').first()
    await expect(menu).toBeVisible({ timeout: 5_000 })
  })
})