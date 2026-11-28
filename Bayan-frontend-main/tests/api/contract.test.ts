import { describe, it, expect, vi, beforeEach } from 'vitest'

// T4.1: API contract tests. These assert the request shapes the frontend emits
// for endpoints whose backend contract is still pending confirmation. They run
// without a live backend by mocking the shared axios client, and act as a guard
// so the frontend never silently changes the URL/method/body it sends.

type Call = { method: string; url: string; data?: unknown; config?: unknown }

const h = vi.hoisted(() => {
  const calls: Call[] = []
  const mockApiClient = {
    get: vi.fn((url: string, config?: unknown) => {
      calls.push({ method: 'get', url, config })
      return Promise.resolve({ data: {} })
    }),
    post: vi.fn((url: string, data?: unknown, config?: unknown) => {
      calls.push({ method: 'post', url, data, config })
      return Promise.resolve({ data: {} })
    }),
    patch: vi.fn((url: string, data?: unknown, config?: unknown) => {
      calls.push({ method: 'patch', url, data, config })
      return Promise.resolve({ data: {} })
    }),
    delete: vi.fn((url: string, config?: unknown) => {
      calls.push({ method: 'delete', url, config })
      return Promise.resolve({ data: {} })
    }),
    put: vi.fn(),
    head: vi.fn(),
  }
  return { calls, mockApiClient }
})

vi.mock('@/lib/api/client', () => ({
  default: h.mockApiClient,
  fetchWithAuth: vi.fn(),
  isRefreshCookieEnabled: () => false,
}))

import { chatApi } from '@/lib/api/chat'
import { booksApi } from '@/lib/api/books'

beforeEach(() => {
  h.calls.length = 0
})

describe('chat API contract', () => {
  it('editMessage → PATCH /chat/messages/:id with { content }', async () => {
    await chatApi.editMessage('msg_123', 'edited text')
    expect(h.calls).toContainEqual({
      method: 'patch',
      url: '/chat/messages/msg_123',
      data: { content: 'edited text' },
    })
  })

  it('deleteMessage → DELETE /chat/messages/:id', async () => {
    await chatApi.deleteMessage('msg_abc')
    expect(h.calls.some((c) => c.method === 'delete' && c.url === '/chat/messages/msg_abc')).toBe(true)
  })
})

describe('books search contract', () => {
  it('search → GET /books/search with query params', async () => {
    await booksApi.search({ q: 'Author Name', page_size: 24 })
    const call = h.calls.find((c) => c.method === 'get' && c.url === '/books/search')
    expect(call).toBeDefined()
    expect(call?.config).toMatchObject({ params: { q: 'Author Name', page_size: 24 } })
  })
})
