import { defineConfig, devices } from '@playwright/test'
import { resolve } from 'path'

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['html', { open: 'never' }], ['list']],
  // Discovery surfaces render dev fixtures first and swap in the real payload,
  // so a control can legitimately appear seconds after navigation once several
  // API calls resolve. 5s (the default) is not enough on a loaded local stack;
  // this widens settling, not the assertions.
  expect: { timeout: 15_000 },
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'ar-SA',
    timezoneId: 'Asia/Riyadh',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // This container has a 64 MB /dev/shm, which Chromium's renderer uses as
        // shared memory. Past ~300 serial tests the renderers ran out and the
        // run died with "Page crashed" on pages unrelated to the test (billing,
        // publish, reader, search). Falling back to /tmp keeps long suites stable.
        launchOptions: { args: ['--disable-dev-shm-usage'] },
      },
    },
    {
      name: 'staging',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: process.env.STAGING_URL || 'http://localhost:3000',
      },
      testMatch: /.*\.spec\.ts/,
    },
  ],
  /* Global setup: runs once before all tests. Also clears the local rate-limit
   * buckets, which is why it is not gated on STAGING_URL — that part no-ops
   * against staging. */
  globalSetup: resolve('./tests/e2e/global-setup.ts'),
  webServer: process.env.CI || process.env.STAGING_URL
    ? undefined
    : {
        command: 'pnpm dev',
        url: BASE_URL,
        reuseExistingServer: true,
        timeout: 120_000,
      },
})
