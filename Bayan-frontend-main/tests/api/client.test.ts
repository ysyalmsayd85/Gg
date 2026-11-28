import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ErrorCode } from '@/lib/types/api'

const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: vi.fn((k: string) => store[k] ?? null),
    setItem: vi.fn((k: string, v: string) => { store[k] = v }),
    removeItem: vi.fn((k: string) => { delete store[k] }),
    clear: vi.fn(() => { store = {} }),
  }
})()

Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock })

let reqHandler: Function
let reqErrorHandler: Function
let resSuccessHandler: Function
let resErrorHandler: Function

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
      request: { use: vi.fn((h: Function, eh: Function) => { reqHandler = h; reqErrorHandler = eh }) },
      response: { use: vi.fn((h: Function, e: Function) => { resSuccessHandler = h; resErrorHandler = e }) },
    }
    fn.post = vi.fn()
    fn.get = vi.fn()
    fn.put = vi.fn()
    fn.delete = vi.fn()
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

function makeErr(msg: string, status: number, data: any = {}) {
  const err = new Error(msg) as any
  err.config = {}
  err.response = { status, data }
  return err
}

describe('apiClient interceptors', () => {
  beforeEach(async () => {
    localStorageMock.clear()
    // Legacy interim transport is now the explicit opt-out (5.6): these
    // bearer-interceptor tests pin it so the cookie contract stays ON by default.
    process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'false'
    const { clearTokens, resetAuthState } = await import('@/lib/api/client')
    clearTokens()
    resetAuthState()
    await import('@/lib/api/client')
  })

  it('request interceptor adds Bearer token', async () => {
    const { setTokens } = await import('@/lib/api/client')
    setTokens('test-token', 'refresh-token')

    const config = { headers: {} }
    const result = reqHandler(config)

    expect(result.headers.Authorization).toBe('Bearer test-token')
  })

  it('request interceptor skips token when no token', async () => {
    const config = { headers: {} }
    const result = reqHandler(config)

    expect(result.headers.Authorization).toBeUndefined()
  })

  it('request interceptor error handler rejects', async () => {
    await expect(reqErrorHandler(new Error('Req failed'))).rejects.toThrow('Req failed')
  })

  it('response success handler returns response', () => {
    const resp = { data: 'ok' }
    expect(resSuccessHandler(resp)).toBe(resp)
  })

  it('maps 400 to INVALID_INPUT', async () => {
    await expect(resErrorHandler(makeErr('Bad', 400))).rejects.toMatchObject({
      code: ErrorCode.INVALID_INPUT, status: 400,
    })
  })

  it('maps 401 without retry to UNAUTHENTICATED', async () => {
    const err = makeErr('Unauthorized', 401)
    err.config._retry = true
    await expect(resErrorHandler(err)).rejects.toMatchObject({
      code: ErrorCode.UNAUTHENTICATED, status: 401,
    })
  })

  it('maps 401 with _retry but no matching code to UNAUTHENTICATED', async () => {
    const err = makeErr('Unauthorized', 401, { code: 'UNKNOWN_CODE' })
    err.config._retry = true
    await expect(resErrorHandler(err)).rejects.toMatchObject({
      code: ErrorCode.UNAUTHENTICATED,
    })
  })

  it('maps 403 to PERMISSION_DENIED', async () => {
    await expect(resErrorHandler(makeErr('Forbidden', 403))).rejects.toMatchObject({
      code: ErrorCode.PERMISSION_DENIED, status: 403,
    })
  })

  it('maps 404 to NOT_FOUND', async () => {
    await expect(resErrorHandler(makeErr('NF', 404))).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND, status: 404,
    })
  })

  it('maps 409 to CONFLICT', async () => {
    await expect(resErrorHandler(makeErr('Conflict', 409))).rejects.toMatchObject({
      code: ErrorCode.CONFLICT, status: 409,
    })
  })

  it('maps 422 to VALIDATION_ERROR', async () => {
    await expect(resErrorHandler(makeErr('Valid', 422))).rejects.toMatchObject({
      code: ErrorCode.VALIDATION_ERROR, status: 422,
    })
  })

  it('maps 429 to RATE_LIMITED', async () => {
    await expect(resErrorHandler(makeErr('Rate', 429))).rejects.toMatchObject({
      code: ErrorCode.RATE_LIMITED, status: 429,
    })
  })

  it('maps 500 to INTERNAL', async () => {
    await expect(resErrorHandler(makeErr('Server', 500))).rejects.toMatchObject({
      code: ErrorCode.INTERNAL, status: 500,
    })
  })

  it('maps 503 to UNAVAILABLE', async () => {
    await expect(resErrorHandler(makeErr('Unavail', 503))).rejects.toMatchObject({
      code: ErrorCode.UNAVAILABLE, status: 503,
    })
  })

  it('maps unknown status to INTERNAL', async () => {
    await expect(resErrorHandler(makeErr('Unknown', 999))).rejects.toMatchObject({
      code: ErrorCode.INTERNAL, status: 999,
    })
  })

  it('maps TOKEN_EXPIRED error code', async () => {
    const err = makeErr('Expired', 401, { code: 'TOKEN_EXPIRED' })
    err.config._retry = true
    await expect(resErrorHandler(err)).rejects.toMatchObject({
      code: ErrorCode.TOKEN_EXPIRED,
    })
  })

  it('maps VERIFICATION_REQUIRED error code', async () => {
    await expect(resErrorHandler(makeErr('Verify', 403, { code: 'VERIFICATION_REQUIRED' }))).rejects.toMatchObject({
      code: ErrorCode.VERIFICATION_REQUIRED,
    })
  })

  it('maps QUOTA_EXCEEDED from nested detail', async () => {
    await expect(resErrorHandler(makeErr('Quota', 403, { detail: { detail: 'Quota exceeded', code: 'QUOTA_EXCEEDED' } }))).rejects.toMatchObject({
      code: ErrorCode.QUOTA_EXCEEDED, message: 'Quota exceeded',
    })
  })

  it('maps RATE_LIMITED error code', async () => {
    await expect(resErrorHandler(makeErr('Rate', 429, { code: 'RATE_LIMITED' }))).rejects.toMatchObject({
      code: ErrorCode.RATE_LIMITED,
    })
  })

  it('maps INVALID_INPUT error code', async () => {
    await expect(resErrorHandler(makeErr('Input', 400, { code: 'INVALID_INPUT' }))).rejects.toMatchObject({
      code: ErrorCode.INVALID_INPUT,
    })
  })

  it('maps UNAVAILABLE error code', async () => {
    await expect(resErrorHandler(makeErr('Unavail', 503, { code: 'UNAVAILABLE' }))).rejects.toMatchObject({
      code: ErrorCode.UNAVAILABLE,
    })
  })

  it('maps INTERNAL error code', async () => {
    await expect(resErrorHandler(makeErr('Internal', 500, { code: 'INTERNAL' }))).rejects.toMatchObject({
      code: ErrorCode.INTERNAL,
    })
  })

  it('rejects error without config', async () => {
    const err = new Error('No config') as any
    err.config = null

    await expect(resErrorHandler(err)).rejects.toThrow('No config')
  })

  it('handles string detail from API', async () => {
    await expect(resErrorHandler(makeErr('Bad', 400, { detail: 'Bad input' }))).rejects.toMatchObject({
      message: 'Bad input', status: 400,
    })
  })

  it('401 retry with valid refresh token succeeds', async () => {
    const { setTokens } = await import('@/lib/api/client')
    setTokens('old-at', 'rt-valid')
    const axiosModule = await import('axios')
    const axiosPost = vi.mocked(axiosModule.default.post)
    axiosPost.mockResolvedValue({
      data: { access_token: 'new-at', refresh_token: 'new-rt' },
    })

    const { default: apiClient } = await import('@/lib/api/client')
    vi.mocked(apiClient).mockResolvedValue({ data: 'retried' })

    const err = makeErr('Unauthorized', 401)
    err.config = { headers: { Authorization: 'Bearer old' } }
    const result = await resErrorHandler(err)

    expect(result).toEqual({ data: 'retried' })
    const { getAccessToken } = await import('@/lib/api/client')
    expect(getAccessToken()).toBe('new-at')
  })

  it('401 retry with missing refresh token rejects', async () => {
    const { setTokens } = await import('@/lib/api/client')
    setTokens('old-at', 'rt-valid')
    const axiosModule = await import('axios')
    vi.mocked(axiosModule.default.post).mockRejectedValue(new Error('Refresh failed'))

    const err = makeErr('Unauthorized', 401)
    err.config = {}

    await expect(resErrorHandler(err)).rejects.toMatchObject({
      code: ErrorCode.UNAUTHENTICATED,
    })
  })

  it('401 concurrent retry queues requests', async () => {
    const { setTokens } = await import('@/lib/api/client')
    setTokens('old-at', 'rt-valid')
    const axiosModule = await import('axios')
    vi.mocked(axiosModule.default.post).mockResolvedValue({
      data: { access_token: 'new-at', refresh_token: 'new-rt' },
    })
    const { default: apiClient } = await import('@/lib/api/client')
    vi.mocked(apiClient).mockResolvedValue({ data: 'retried' })

    const err1 = makeErr('Unauthorized', 401)
    err1.config = { headers: { Authorization: 'Bearer old' } }
    const err2 = makeErr('Unauthorized', 401)
    err2.config = { headers: { Authorization: 'Bearer old' } }

    const [r1, r2] = await Promise.all([resErrorHandler(err1), resErrorHandler(err2)])

    expect(r1).toEqual({ data: 'retried' })
    expect(r2).toEqual({ data: 'retried' })
    expect(err2.config.headers.Authorization).toBe('Bearer new-at')
  })

  it('maps 403 with code PERMISSION_DENIED', async () => {
    await expect(resErrorHandler(makeErr('Forbid', 403, { code: 'PERMISSION_DENIED' }))).rejects.toMatchObject({
      code: ErrorCode.PERMISSION_DENIED, message: 'Permission denied',
    })
  })

  it('401 concurrent with failing refresh rejects both', async () => {
    const err1 = makeErr('Unauthorized', 401)
    err1.config = {}
    const err2 = makeErr('Unauthorized', 401)
    err2.config = {}

    await expect(Promise.all([resErrorHandler(err1), resErrorHandler(err2)])).rejects.toMatchObject({
      code: ErrorCode.UNAUTHENTICATED,
    })
  })

  it('401 retry with headers sets authorization', async () => {
    const { setTokens } = await import('@/lib/api/client')
    setTokens('old-at', 'rt-valid')
    const axiosModule = await import('axios')
    vi.mocked(axiosModule.default.post).mockResolvedValue({
      data: { access_token: 'new-at', refresh_token: 'new-rt' },
    })
    const { default: apiClient } = await import('@/lib/api/client')
    vi.mocked(apiClient).mockResolvedValue({ data: 'retried' })

    const err = makeErr('Unauthorized', 401)
    err.config = { headers: { Authorization: 'Bearer old' } }
    const result = await resErrorHandler(err)

    expect(result).toEqual({ data: 'retried' })
    expect(err.config.headers.Authorization).toBe('Bearer new-at')
  })
})

// ---- T4.1: cross-tab rotation coordination ----

class FakeBroadcastChannel {
  static instances: FakeBroadcastChannel[] = []
  static sent: Array<Record<string, unknown>> = []
  onmessage: ((ev: { data: unknown }) => void) | null = null
  constructor(public name: string) {
    FakeBroadcastChannel.instances.push(this)
  }
  postMessage(msg: Record<string, unknown>) {
    FakeBroadcastChannel.sent.push(msg)
  }
  close() {}
}

// Stub BEFORE the first dynamic import of '@/lib/api/client': the module
// creates (and caches) its auth channel eagerly at import time.
vi.stubGlobal('BroadcastChannel', FakeBroadcastChannel)

describe('cross-tab token coordination (T4.1)', () => {
  beforeEach(async () => {
    localStorageMock.clear()
    sessionStorage.clear()
    FakeBroadcastChannel.sent = []
    process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'false'
    const { clearTokens, resetAuthState } = await import('@/lib/api/client')
    clearTokens()
    resetAuthState()
  })

  // The client caches a single channel per module registry — it is
  // instances[0], created during the first import below.
  function cachedChannel(): FakeBroadcastChannel {
    return FakeBroadcastChannel.instances[0]
  }

  it('broadcast carries the rotated tokens so siblings can adopt them', async () => {
    const client = await import('@/lib/api/client')
    const axiosModule = await import('axios')
    vi.mocked(axiosModule.default.post).mockResolvedValue({
      data: { access_token: 'rotated-at', refresh_token: 'rotated-rt' },
    })
    client.setTokens('stale-at', 'stale-rt')

    await client.refreshTokens()

    expect(FakeBroadcastChannel.sent).toContainEqual({
      type: 'tokens-refreshed',
      accessToken: 'rotated-at',
      refreshToken: 'rotated-rt',
    })
  })

  it('receiving tab adopts rotated tokens into memory and its own storage', async () => {
    const client = await import('@/lib/api/client')
    const axiosModule = await import('axios')
    vi.mocked(axiosModule.default.post).mockResolvedValue({
      data: { access_token: 'tab-at', refresh_token: 'tab-rt' },
    })
    client.setTokens('old-at', 'old-rt')
    await client.refreshTokens()

    // Simulate a SIBLING tab's refresh broadcast arriving on this channel
    cachedChannel().onmessage?.({
      data: { type: 'tokens-refreshed', accessToken: 'sibling-at', refreshToken: 'sibling-rt' },
    })

    expect(client.getAccessToken()).toBe('sibling-at')
    expect(client.getRefreshToken()).toBe('sibling-rt')
    expect(sessionStorage.getItem('bayan_refresh_token')).toBe('sibling-rt')
  })

  it('legacy bare signal still clears access and re-reads own storage', async () => {
    const client = await import('@/lib/api/client')
    client.setTokens('old-at', 'kept-rt')

    // Force channel creation via a real refresh first (handler must be set)
    const axiosModule = await import('axios')
    vi.mocked(axiosModule.default.post).mockResolvedValue({
      data: { access_token: 'at2', refresh_token: 'rt2' },
    })
    await client.refreshTokens()

    cachedChannel().onmessage?.({ data: { type: 'tokens-refreshed' } })

    expect(client.getAccessToken()).toBeNull()
    // refresh token survives from this tab's own storage for the next refresh
    expect(client.getRefreshToken()).toBe('rt2')
  })
})
