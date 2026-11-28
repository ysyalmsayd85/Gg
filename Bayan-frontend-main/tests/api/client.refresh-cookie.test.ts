import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ErrorCode } from '@/lib/types/api'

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
  const createMockInstance = () => {
    const fn: any = vi.fn()
    fn.interceptors = {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    }
    fn.post = vi.fn()
    return fn
  }
  return {
    default: {
      create: vi.fn(createMockInstance),
      post: vi.fn(),
    },
    AxiosError: MockAxiosError,
  }
})

vi.mock('@/lib/api/refresh-instrumentation', () => ({
  onRefreshStart: vi.fn(),
  onRefreshEnd: vi.fn(),
}))

describe('refresh-token transport (T4.1)', () => {
  beforeEach(async () => {
    delete process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE
    sessionStorage.clear()
    const { clearTokens, resetAuthState } = await import('@/lib/api/client')
    clearTokens()
    resetAuthState()
  })

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE
  })

  it('cookie mode: refreshes with empty body + credentials and stores no token material', async () => {
    process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'true'
    const client = await import('@/lib/api/client')
    const axiosModule = await import('axios')
    // Backend response carries NO refresh_token — it lives in the httpOnly cookie
    vi.mocked(axiosModule.default.post).mockResolvedValue({
      data: { access_token: 'cookie-at' },
    })

    await expect(client.refreshTokens()).resolves.toBe('cookie-at')

    expect(axiosModule.default.post).toHaveBeenCalledWith(
      'http://localhost:8000/api/v1/auth/refresh',
      {},
      { withCredentials: true, timeout: 10000 },
    )
    expect(client.getAccessToken()).toBe('cookie-at')
    expect(client.getRefreshToken()).toBeNull()
    expect(sessionStorage.getItem('bayan_refresh_token')).toBeNull()
  })

  it('cookie mode: does not require an in-memory refresh token', async () => {
    process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'true'
    const client = await import('@/lib/api/client')
    const axiosModule = await import('axios')
    vi.mocked(axiosModule.default.post).mockResolvedValue({
      data: { access_token: 'cookie-at' },
    })

    // No setTokens call — JS holds no refresh token at all, yet refresh works
    await expect(client.refreshTokens()).resolves.toBe('cookie-at')
  })

  it('legacy interim mode (explicit opt-out): posts the in-memory refresh token without credentials', async () => {
    process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'false'
    const client = await import('@/lib/api/client')
    const axiosModule = await import('axios')
    vi.mocked(axiosModule.default.post).mockResolvedValue({
      data: { access_token: 'a2', refresh_token: 'r2' },
    })
    client.setTokens('at', 'body-rt')

    await client.refreshTokens()

    expect(axiosModule.default.post).toHaveBeenCalledWith(
      'http://localhost:8000/api/v1/auth/refresh',
      { refresh_token: 'body-rt' },
      { withCredentials: false, timeout: 10000 },
    )
    expect(client.getRefreshToken()).toBe('r2')
    expect(sessionStorage.getItem('bayan_refresh_token')).toBe('r2')
  })

  it('legacy interim mode (explicit opt-out): still refuses to refresh with no refresh token', async () => {
    process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'false'
    const client = await import('@/lib/api/client')
    await expect(client.refreshTokens()).rejects.toMatchObject({
      code: ErrorCode.UNAUTHENTICATED,
    })
  })
})
