import { describe, it, expect, vi, beforeEach } from 'vitest'

// T4: contract test for the READING_PROGRESS_SYNC pending backend contract
// (GET/PUT /users/me/reading-progress). Runs without a live backend by mocking
// the shared axios client, guarding the request/response shapes.

type Call = { method: string; url: string; data?: unknown }

const h = vi.hoisted(() => {
  const calls: Call[] = []
  const mockApiClient = {
    get: vi.fn((url: string) => {
      calls.push({ method: 'get', url })
      return Promise.resolve({ data: {} })
    }),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn((url: string, data?: unknown) => {
      calls.push({ method: 'put', url, data })
      return Promise.resolve({ data: {} })
    }),
    delete: vi.fn(),
  }
  return { calls, mockApiClient }
})

vi.mock('@/lib/api/client', () => ({ default: h.mockApiClient }))

import { readingProgressApi } from '@/lib/api/reading-progress'

beforeEach(() => {
  h.calls.length = 0
})

describe('READING_PROGRESS_SYNC contract', () => {
  it('getAll → GET /users/me/reading-progress', async () => {
    await readingProgressApi.getAll()
    expect(h.calls.some((c) => c.method === 'get' && c.url === '/users/me/reading-progress')).toBe(true)
  })

  it('get → GET /users/me/reading-progress/:bookId', async () => {
    await readingProgressApi.get('7')
    expect(h.calls.some((c) => c.method === 'get' && c.url === '/users/me/reading-progress/7')).toBe(true)
  })

  it('put → PUT /users/me/reading-progress/:bookId with page/total_pages/percent', async () => {
    await readingProgressApi.put('7', { page: 12, total_pages: 200, percent: 6 })
    const call = h.calls.find((c) => c.method === 'put' && c.url === '/users/me/reading-progress/7')
    expect(call).toBeDefined()
    expect(call?.data).toMatchObject({ page: 12, total_pages: 200, percent: 6 })
  })
})
