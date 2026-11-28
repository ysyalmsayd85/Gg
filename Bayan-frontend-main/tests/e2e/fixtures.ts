/**
 * Playwright custom fixtures — extends the base `test` with authenticated
 * page contexts and pre-fetched test data.
 *
 * Usage:
 *   import { test, expect } from './fixtures'
 *   test('authenticated flow', async ({ authenticatedPage, testUser }) => { ... })
 */
import { test as base, expect, type Page } from '@playwright/test'
import { loginUser, injectAuthState, getFirstBookId, searchBooks, type TestUser } from './helpers'

interface BayanFixtures {
  /** Page that is pre-authenticated as the primary test user. */
  authenticatedPage: Page
  /** The primary test user credentials and tokens. */
  testUser: TestUser
  /** The secondary test user credentials and tokens. */
  secondUser: TestUser
  /** A valid book ID fetched from the API at setup time. */
  bookId: string
  /** Search results for a common query. */
  searchResults: { id: string; title: string }[]
}

export const test = base.extend<BayanFixtures>({
  authenticatedPage: async ({ page, request }, use) => {
    const email = process.env.E2E_EMAIL || 'test-user@example.com'
    const password = process.env.E2E_PASSWORD || 'TestPassword123!'
    const name = process.env.E2E_USER_NAME || 'E2E Test User'

    const user: TestUser = { email, password, name }
    const tokens = await loginUser(request, user)

    await injectAuthState(page, tokens, { email, name })
    await use(page)
  },

  testUser: async ({ request }, use) => {
    const email = process.env.E2E_EMAIL || 'test-user@example.com'
    const password = process.env.E2E_PASSWORD || 'TestPassword123!'
    const name = process.env.E2E_USER_NAME || 'E2E Test User'

    const user: TestUser = { email, password, name }
    const tokens = await loginUser(request, user)
    user.tokens = tokens
    await use(user)
  },

  secondUser: async ({ request }, use) => {
    const email = process.env.E2E_EMAIL_2 || 'test-user-2@example.com'
    const password = process.env.E2E_PASSWORD_2 || 'TestPassword123!'

    const user: TestUser = { email, password }
    const tokens = await loginUser(request, user)
    user.tokens = tokens
    await use(user)
  },

  bookId: async ({ request }, use) => {
    const email = process.env.E2E_EMAIL || 'test-user@example.com'
    const password = process.env.E2E_PASSWORD || 'TestPassword123!'
    const tokens = await loginUser(request, { email, password })
    // null when the backend has no seeded corpus; consuming tests skip on it.
    const id = await getFirstBookId(request, tokens.access_token)
    await use((id ?? undefined) as string)
  },

  searchResults: async ({ request }, use) => {
    const email = process.env.E2E_EMAIL || 'test-user@example.com'
    const password = process.env.E2E_PASSWORD || 'TestPassword123!'
    const tokens = await loginUser(request, { email, password })
    const results = await searchBooks(
      request,
      tokens.access_token,
      'فقه',
    )
    await use(results)
  },
})

export { expect }
