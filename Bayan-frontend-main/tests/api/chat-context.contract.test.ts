import { describe, it, expect, vi, beforeEach } from 'vitest'

// T4: contract test for the AI_BOOK_CONTEXT pending backend contract
// (POST /chat/send with system_prompt and book context). Runs without a live
// backend by mocking fetchWithAuth, guarding the request body the frontend
// emits.

const h = vi.hoisted(() => {
  const calls: { url: string; body: unknown }[] = []
  const mockFetch = vi.fn(async (url: string, init?: { body?: string }) => {
    calls.push({ url, body: init?.body ? JSON.parse(init.body) : undefined })
    return new Response('', { status: 200 })
  })
  return { calls, mockFetch }
})

vi.mock('@/lib/api/client', () => ({
  default: { post: vi.fn(), get: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
  fetchWithAuth: h.mockFetch,
}))
vi.mock('@/lib/api/constants', () => ({ API_BASE_URL: 'http://localhost:8000/api/v1' }))

import { chatApi } from '@/lib/api/chat'

beforeEach(() => {
  h.calls.length = 0
})

describe('AI_BOOK_CONTEXT contract', () => {
  it('sendMessageStream sends system_prompt context in the body', async () => {
    await chatApi.sendMessageStream('hi', [], undefined, 'conv_1', [], 'Be a helpful tutor', undefined)
    const call = h.calls.find((c) => c.url === 'http://localhost:8000/api/v1/chat/send')
    expect(call).toBeDefined()
    expect((call?.body as { system_prompt?: string }).system_prompt).toBe('Be a helpful tutor')
  })

  it('sendMessageStream sends attached book context in the body', async () => {
    await chatApi.sendMessageStream(
      'summarize',
      [],
      undefined,
      'conv_1',
      [],
      undefined,
      { id: 'bk_9', title: 'Moby-Dick', author: 'Melville' },
    )
    const call = h.calls.find((c) => c.url === 'http://localhost:8000/api/v1/chat/send')
    expect(call).toBeDefined()
    expect((call?.body as { book?: { id: string; title: string; author: string } }).book).toMatchObject({
      id: 'bk_9',
      title: 'Moby-Dick',
      author: 'Melville',
    })
  })

  it('omits system_prompt/book when not provided', async () => {
    await chatApi.sendMessageStream('plain', [])
    const call = h.calls.find((c) => c.url === 'http://localhost:8000/api/v1/chat/send')
    const body = call?.body as { system_prompt?: string; book?: unknown }
    expect(body.system_prompt).toBeUndefined()
    expect(body.book).toBeUndefined()
  })
})
