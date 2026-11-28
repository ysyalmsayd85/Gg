import { describe, it, expect, vi, beforeEach } from 'vitest'

// T4: contract test for the AUTH_REFRESH_COOKIE pending backend contract
// (POST /auth/refresh). The critical invariant is that in cookie mode the
// refresh token is NEVER sent in the request body — it travels only in the
// httpOnly cookie the browser attaches. Heavy transport coverage already lives
// in client.refresh-cookie.test.ts; this file guards the documented contract
// shape specifically.

vi.mock('axios', () => {
  class MockAxiosError extends Error {
    config: any
    response: any
    isAxiosError = true
    constructor(msg: string) {
      super(msg)
      this.config = {}
      this.response = undefined
      this.name = 'AxiosError'
    }
  }
  return {
    default: { create: vi.fn(() => ({ post: vi.fn(), interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } } })), post: vi.fn() },
    AxiosError: MockAxiosError,
  }
})
vi.mock('@/lib/api/refresh-instrumentation', () => ({ onRefreshStart: vi.fn(), onRefreshEnd: vi.fn() }))

describe('AUTH_REFRESH_COOKIE contract', () => {
  beforeEach(async () => {
    delete process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE
    sessionStorage.clear()
    const { clearTokens } = await import('@/lib/api/client')
    clearTokens()
  })
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE
  })

  it('cookie mode: POST /auth/refresh uses empty body + withCredentials, no refresh_token in body', async () => {
    process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'true'
    const client = await import('@/lib/api/client')
    const axios = await import('axios')
    vi.mocked(axios.default.post).mockResolvedValue({ data: { access_token: 'at' } })

    await client.refreshTokens()

    expect(axios.default.post).toHaveBeenCalledWith(
      'http://localhost:8000/api/v1/auth/refresh',
      {},
      expect.objectContaining({ withCredentials: true }),
    )
    const [, body] = vi.mocked(axios.default.post).mock.calls[0]
    expect(body).toEqual({})
  })
})
