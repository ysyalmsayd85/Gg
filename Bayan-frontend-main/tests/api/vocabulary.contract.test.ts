import { describe, it, expect, vi, beforeEach } from 'vitest'

// T4: contract tests for the vocabulary endpoints (Phase 2.3). Assert request
// shapes against the shared axios client without a live backend. Live
// request/response verification is deferred until staging testing; these
// lock the frontend's HTTP contract (method + path + payload keys).

type Call = { method: string; url: string; payload?: unknown }

const h = vi.hoisted(() => {
  const calls: Call[] = []
  const word = {
    id: '1',
    user_id: 'u1',
    word: 'kitab',
    translation: 'book',
    source_language: 'ar',
    target_language: 'en',
    status: 'new',
    difficulty: 0,
    srs: { ease_factor: 2.5, interval: 0, repetitions: 0, next_review: '2026-01-01T00:00:00Z' },
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    review_count: 0,
    correct_count: 0,
  }
  const mockApiClient = {
    get: vi.fn(() => Promise.resolve({ data: { words: [word], total: 1, stats: {} } })),
    post: vi.fn(() => Promise.resolve({ data: word })),
    patch: vi.fn(() => Promise.resolve({ data: word })),
    put: vi.fn(),
    delete: vi.fn(() => Promise.resolve({ data: {} })),
    record(method: string, url: string, payload?: unknown) {
      calls.push({ method, url, payload })
    },
  }
  for (const m of ['get', 'post', 'patch', 'put', 'delete']) {
    const orig = mockApiClient[m]
    mockApiClient[m] = (...args: any[]) => {
      mockApiClient.record(m, args[0], args[1])
      return orig(...args)
    }
  }
  return { calls, mockApiClient }
})

vi.mock('@/lib/api/client', () => ({ default: h.mockApiClient }))

import { vocabularyApi } from '@/lib/api/vocabulary'

beforeEach(() => {
  h.calls.length = 0
})

describe('Vocabulary contract (2.3)', () => {
  it('saveWord → POST /vocabulary with snake_case word payload', async () => {
    await vocabularyApi.saveWord({
      word: 'kitab',
      translation: 'book',
      sourceLanguage: 'ar',
      targetLanguage: 'en',
      sentence: 'Ana aqra kitab',
      bookId: 'b1',
      paragraphIndex: 3,
      page: 5,
    })
    const call = h.calls.find((c) => c.method === 'post' && c.url === '/vocabulary')
    expect(call).toBeTruthy()
    const p = call!.payload as Record<string, unknown>
    expect(p.word).toBe('kitab')
    expect(p.translation).toBe('book')
    expect(p.source_language).toBe('ar')
    expect(p.target_language).toBe('en')
    expect(p.sentence).toBe('Ana aqra kitab')
    expect(p.book_id).toBe('b1')
    expect(p.paragraph_index).toBe(3)
    expect(p.page).toBe(5)
  })

  it('listWords → GET /vocabulary with query params', async () => {
    await vocabularyApi.listWords({ status: 'learning', search: 'kit', sort: 'created_at', page: 2, limit: 30 })
    const call = h.calls.find((c) => c.method === 'get' && c.url === '/vocabulary')
    expect(call).toBeTruthy()
    // Query params passed via the config params object.
    const params = (call!.payload as { params: URLSearchParams }).params
    expect(params.get('status')).toBe('learning')
    expect(params.get('search')).toBe('kit')
    expect(params.get('sort')).toBe('created_at')
    expect(params.get('page')).toBe('2')
    expect(params.get('limit')).toBe('30')
  })

  it('updateWord → PATCH /vocabulary/{id} including sentence (re-save of existing word)', async () => {
    await vocabularyApi.updateWord('42', { sentence: 'New sentence', difficulty: 3 })
    const call = h.calls.find((c) => c.method === 'patch' && c.url === '/vocabulary/42')
    expect(call).toBeTruthy()
    expect(call!.payload).toMatchObject({ sentence: 'New sentence', difficulty: 3 })
  })

  it('deleteWord → DELETE /vocabulary/{id}', async () => {
    await vocabularyApi.deleteWord('42')
    expect(h.calls.some((c) => c.method === 'delete' && c.url === '/vocabulary/42')).toBe(true)
  })

  it('submitReview → POST /vocabulary/review with word_id + answer', async () => {
    await vocabularyApi.submitReview('42', 'again')
    const call = h.calls.find((c) => c.method === 'post' && c.url === '/vocabulary/review')
    expect(call).toBeTruthy()
    expect(call!.payload).toMatchObject({ word_id: '42', answer: 'again' })
  })
})
