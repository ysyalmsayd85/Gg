import { describe, it, expect, vi, beforeEach } from 'vitest'

// T4: contract test for the HIGHLIGHTS pending backend contract
// (POST/GET /books/{id}/notes with a highlight anchor). Runs without a live
// backend by mocking the shared axios client, guarding the request shape the
// frontend emits.

type Call = { method: string; url: string; data?: unknown }

const h = vi.hoisted(() => {
  const calls: Call[] = []
  const mockApiClient = {
    get: vi.fn((url: string) => {
      calls.push({ method: 'get', url })
      return Promise.resolve({ data: { notes: [], total: 0 } })
    }),
    post: vi.fn((url: string, data?: unknown) => {
      calls.push({ method: 'post', url, data })
      return Promise.resolve({ data: {} })
    }),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  }
  return { calls, mockApiClient }
})

vi.mock('@/lib/api/client', () => ({ default: h.mockApiClient }))

import { readerApi } from '@/lib/api/reader'

beforeEach(() => {
  h.calls.length = 0
})

describe('HIGHLIGHTS contract', () => {
  it('createNote sends a valid anchor on POST /books/:id/notes', async () => {
    const anchor = { paragraph_index: 3, start_offset: 10, end_offset: 25 }
    await readerApi.createNote(42, {
      page: 5,
      quote: 'highlighted text',
      color: '#1D4ED8',
      anchor,
    })
    const call = h.calls.find((c) => c.method === 'post' && c.url === '/books/42/notes')
    expect(call).toBeDefined()
    expect(call?.data).toMatchObject({ anchor })
    const sent = (call?.data as { anchor: { start_offset: number; end_offset: number } }).anchor
    expect(sent.end_offset).toBeGreaterThan(sent.start_offset)
  })

  it('getNotes reads from GET /books/:id/notes', async () => {
    await readerApi.getNotes(42)
    expect(h.calls.some((c) => c.method === 'get' && c.url === '/books/42/notes')).toBe(true)
  })
})
