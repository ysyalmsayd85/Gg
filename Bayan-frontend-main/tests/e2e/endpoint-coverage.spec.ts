import { test, expect } from '@playwright/test'
import { loginUser, getFirstBookId, saveBook, createCollection, deleteCollection, updateReadingProgress, getNotifications, getBookContent, getMe, type AuthTokens } from './helpers'

test.describe('Untested Endpoint Coverage', () => {
  // Log in per test rather than caching tokens from a `beforeAll` closure.
  // With `fullyParallel: true` a test can land in a fresh worker, where the
  // describe-scoped `tokens` is still undefined (H-3 in the Phase 2 report).
  async function authed(
    request: import('@playwright/test').APIRequestContext,
  ): Promise<AuthTokens> {
    return loginUser(request, {
      email: process.env.E2E_EMAIL || 'test-user@example.com',
      password: process.env.E2E_PASSWORD || 'TestPassword123!',
    })
  }

  test('GET /users/me returns current user', async ({ request }) => {
    const tokens = await authed(request)
    const user = await getMe(request, tokens.access_token)
    expect(user).toHaveProperty('id')
    expect(user).toHaveProperty('email')
    expect(typeof user.id).toBe('string')
  })

  test('PUT /users/me/reading-progress/:bookId updates progress', async ({ request }) => {
    const tokens = await authed(request)
    const bookId = await getFirstBookId(request, tokens.access_token)
    test.skip(!bookId, 'No books available')

    await updateReadingProgress(request, tokens.access_token, bookId!, 5)

    const res = await request.get(
      `${process.env.STAGING_URL || 'http://localhost:8000/api/v1'}/users/me/reading-progress/${bookId}`,
      { headers: { Authorization: `Bearer ${tokens.access_token}` } },
    )
    expect(res.ok()).toBe(true)
    const data = await res.json()
    // ReadingProgressOut carries `page` (and `percent`), not `current_page`.
    expect(data).toHaveProperty('page')
  })

  test('DELETE /users/me/saved-books/:bookId removes saved book', async ({ request }) => {
    const tokens = await authed(request)
    const bookId = await getFirstBookId(request, tokens.access_token)
    test.skip(!bookId, 'No books available')

    await saveBook(request, tokens.access_token, bookId!)

    const delRes = await request.delete(
      `${process.env.STAGING_URL || 'http://localhost:8000/api/v1'}/users/me/saved-books/${bookId}`,
      { headers: { Authorization: `Bearer ${tokens.access_token}` } },
    )
    expect(delRes.ok()).toBe(true)
  })

  test('DELETE /users/me/collections/:id removes collection', async ({ request }) => {
    const tokens = await authed(request)
    const collectionId = await createCollection(request, tokens.access_token, 'test-delete-collection')
    expect(collectionId).toBeTruthy()

    await deleteCollection(request, tokens.access_token, collectionId)

    const res = await request.get(
      `${process.env.STAGING_URL || 'http://localhost:8000/api/v1'}/users/me/collections`,
      { headers: { Authorization: `Bearer ${tokens.access_token}` } },
    )
    expect(res.ok()).toBe(true)
    const data = await res.json()
    const collections = Array.isArray(data) ? data : data.results ?? data.collections ?? []
    const found = collections.find((c: { id: string }) => c.id === collectionId)
    expect(found).toBeUndefined()
  })

  test('GET /users/me/notifications returns array', async ({ request }) => {
    const tokens = await authed(request)
    const notifications = await getNotifications(request, tokens.access_token)
    expect(Array.isArray(notifications)).toBe(true)
  })

  test('GET /books/:id/content returns book content', async ({ request }) => {
    const tokens = await authed(request)
    const bookId = await getFirstBookId(request, tokens.access_token)
    test.skip(!bookId, 'No books available')

    const content = await getBookContent(request, tokens.access_token, bookId!)
    expect(content).toBeTruthy()
  })
})
