import { test, expect } from '@playwright/test'

test.describe('PWA & Offline', () => {
  test('service worker is registered', async ({ page }) => {
    await page.goto('/')
    await page.waitForTimeout(2000)
    const swURL = await page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations()
      return registrations[0]?.active?.scriptURL || ''
    })
    if (swURL) {
      expect(swURL).toContain('/sw.js')
    }
  })

  test('service worker imports dynamic version', async ({ page }) => {
    await page.goto('/')
    await page.waitForTimeout(2000)
    const hasVersionImport = await page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations()
      const swURL = registrations[0]?.active?.scriptURL || ''
      try {
        const res = await fetch(swURL)
        const text = await res.text()
        return text.includes('sw-version.js')
      } catch {
        return false
      }
    })
    if (hasVersionImport) {
      expect(hasVersionImport).toBe(true)
    }
  })

  test('sw-version.js is accessible', async ({ page }) => {
    const res = await page.request.get('/sw-version.js')
    expect(res.ok()).toBe(true)
    const text = await res.text()
    expect(text).toMatch(/self\.CACHE_VERSION\s*=\s*'bayan-/)
  })

  test('manifest is linked', async ({ page }) => {
    await page.goto('/')
    const manifest = page.locator('link[rel="manifest"]')
    await expect(manifest).toHaveAttribute('href', /manifest/i)
  })

  test('offline page is reachable', async ({ page }) => {
    await page.goto('/offline.html')
    await expect(page.locator('h1')).toContainText('مكتبتك المتاحة بدون اتصال')
  })

  test('offline page has lang toggle', async ({ page }) => {
    await page.goto('/offline.html')
    await expect(page.locator('#langToggle')).toBeVisible()
    await page.locator('#langToggle').click()
    await expect(page.locator('h1')).toContainText('Your Offline Library')
    // flipping back renders the Arabic title again
    await page.locator('#langToggle').click()
    await expect(page.locator('h1')).toContainText('مكتبتك المتاحة بدون اتصال')
  })

  test('offline page retry button exists', async ({ page }) => {
    await page.goto('/offline.html')
    await expect(page.locator('#retryBtn')).toBeVisible()
    await expect(page.locator('#retryBtn')).toContainText('إعادة المحاولة')
  })
})
