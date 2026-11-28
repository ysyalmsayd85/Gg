import { test, expect } from '@playwright/test';

// Reusable smoke tests for discovered public surfaces. These assert only that
// the shell loads without fatal page errors; deeper flows are covered by the
// browser audit runner (browser/run-browser-audit.mjs).
const PUBLIC_ROUTES = ['/auth', '/discover', '/bayan', '/design-system'];

for (const route of PUBLIC_ROUTES) {
  test(`public route ${route} renders without page errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const resp = await page.goto(route, { waitUntil: 'domcontentloaded' });
    expect(resp?.status() ?? 0).toBeLessThan(500);
    await expect(page.locator('body')).toBeVisible();
    expect(errors, `page errors on ${route}`).toEqual([]);
  });
}
