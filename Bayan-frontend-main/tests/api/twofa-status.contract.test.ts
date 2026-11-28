import { describe, it, expect, vi, beforeEach } from 'vitest'

// T4: contract test for the TWO_FA_STATUS backend contract
// (GET /users/me/2fa/status). Asserts the request shape and that a failing
// endpoint REJECTS (no error-swallowing fallback) — the backend is the source
// of truth, so callers surface a real error instead of wrongly concluding the
// user is (not) enrolled.
//
// Runs without a live backend by mocking the shared axios client.

type Call = { method: string; url: string }

const h = vi.hoisted(() => {
  const calls: Call[] = []
  const mockApiClient = {
    get: vi.fn((url: string) => {
      calls.push({ method: 'get', url })
      return Promise.resolve({ data: { enabled: true } })
    }),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  }
  return { calls, mockApiClient }
})

vi.mock('@/lib/api/client', () => ({ default: h.mockApiClient }))

import { accountApi } from '@/lib/api/account'

beforeEach(() => {
  h.calls.length = 0
})

describe('TWO_FA_STATUS contract', () => {
  it('get2faStatus → GET /users/me/2fa/status', async () => {
    const res = await accountApi.get2faStatus()
    expect(h.calls.some((c) => c.method === 'get' && c.url === '/users/me/2fa/status')).toBe(true)
    expect(res.data).toMatchObject({ enabled: true })
  })

  it('REJECTS (does not swallow) when the status endpoint is unavailable', async () => {
    vi.mocked(h.mockApiClient.get).mockRejectedValueOnce(new Error('404'))
    await expect(accountApi.get2faStatus()).rejects.toThrow('404')
  })

  it('reflects the authoritative disabled status without extra fields', async () => {
    vi.mocked(h.mockApiClient.get).mockResolvedValueOnce({ data: { enabled: false } })
    const res = await accountApi.get2faStatus()
    expect(res.data).toEqual({ enabled: false })
  })
})
