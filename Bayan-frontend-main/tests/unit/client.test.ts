import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const { axiosHandlers, axiosInstance, mockAxios, AxiosErrorMock, axiosPost } = vi.hoisted(() => {
  const axiosHandlers: { request: unknown[]; response: unknown[] } = { request: [], response: [] }
  function axiosInstance(config?: unknown) {
    return axiosInstance.__next(config)
  }
  axiosInstance.__next = () => undefined
  axiosInstance.post = vi.fn()
  axiosInstance.interceptors = {
    request: { use: (ok: unknown, err: unknown) => { axiosHandlers.request.push(ok, err); return 1 } },
    response: { use: (ok: unknown, err: unknown) => { axiosHandlers.response.push(ok, err); return 2 } },
  }
  class AxiosError extends Error {
    config: unknown
    constructor(message: string, _code?: string, config?: unknown) {
      super(message)
      this.config = config
    }
  }
  const axiosPost = vi.fn()
  const mockAxios = {
    create: () => axiosInstance,
    post: (...args: unknown[]) => axiosPost(...args),
  }
  axiosInstance.post = axiosPost
  return { axiosHandlers, axiosInstance, mockAxios, AxiosError: AxiosError as unknown as typeof AxiosError, axiosPost }
})

vi.mock('axios', () => ({
  default: mockAxios,
  create: mockAxios.create,
  post: mockAxios.post,
  AxiosError: AxiosErrorMock,
}))

vi.mock('@/lib/api/refresh-instrumentation', () => ({
  onRefreshStart: vi.fn(),
  onRefreshEnd: vi.fn(),
}))

import * as constants from '@/lib/api/constants'
import {
  fetchWithAuth,
  isAccessTokenValid,
  hasStoredTokens,
  setTokens,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  resetAuthState,
  refreshTokens,
  FETCH_TIMEOUT_MS,
  UPLOAD_TIMEOUT_MS,
} from '@/lib/api/client'

const requestOk = axiosHandlers.request[0] as (config: any) => any
const requestErr = axiosHandlers.request[1] as () => any
const responseErr = axiosHandlers.response[1] as (err: any) => Promise<unknown>

function b64url(input: string): string {
  return btoa(input).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function makeToken(payload: Record<string, unknown>): string {
  return `header.${b64url(JSON.stringify(payload))}.sig`
}

function httpError(status: number, data: unknown = {}, config: unknown = {}) {
  return { response: { status, data }, config }
}

let fetchMock: ReturnType<typeof vi.fn>

describe('lib/api/client', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetAuthState()
    clearTokens()
    // Legacy interim transport is now the explicit opt-out (5.6): these
    // bearer-shape tests pin it so the cookie contract stays ON by default.
    process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'false'
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
    delete process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE
  })

  it('isAccessTokenValid reflects expiry with a 10s buffer', () => {
    expect(isAccessTokenValid()).toBe(false)
    setTokens(makeToken({ exp: Math.floor(Date.now() / 1000) + 60 }), 'ref')
    expect(isAccessTokenValid()).toBe(true)
    setTokens(makeToken({ exp: Math.floor(Date.now() / 1000) - 60 }), 'ref')
    expect(isAccessTokenValid()).toBe(false)
    // missing second JWT segment → invalid payload
    setTokens('not-a-jwt', 'ref')
    expect(isAccessTokenValid()).toBe(false)
    // payload without exp claim → invalid
    setTokens(makeToken({ foo: 'bar' }), 'ref')
    expect(isAccessTokenValid()).toBe(false)
  })

  it('hasStoredTokens requires both access and refresh tokens', () => {
    expect(hasStoredTokens()).toBe(false)
    setTokens('acc', 'ref')
    expect(hasStoredTokens()).toBe(true)
    setTokens('acc', null)
    expect(hasStoredTokens()).toBe(false)
  })

  describe('refreshTokens', () => {
    it('rejects when no refresh token exists outside cookie mode', async () => {
      await expect(refreshTokens()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
    })

    it('clearTokens rejects pending refresh-attempt requests and resets the queue (L-9)', async () => {
      setTokens('acc', 'ref')
      // A refresh is in-flight and never settles → isRefreshing stays locked.
      axiosPost.mockReturnValue(new Promise(() => {}))
      refreshTokens()

      // A second caller queues behind the in-flight refresh.
      const stranded = refreshTokens().catch((e: unknown) => e)

      clearTokens()

      const result = await stranded
      // The queued request is rejected rather than hanging forever.
      expect(result).toMatchObject({ code: 'UNAUTHENTICATED' })

      // The queue + lock are fully reset, so a later refresh performs a real
      // POST instead of queueing into the cleared entries.
      setTokens('acc', 'ref')
      axiosPost.mockResolvedValue({ data: { access_token: 'acc2', refresh_token: 'ref2' } })
      await expect(refreshTokens()).resolves.toBe('acc2')
    })

    it('refreshes with a bearer-mode shape and resolves the rotation', async () => {
      axiosPost.mockResolvedValue({
        data: { access_token: 'newAcc', refresh_token: 'newRef' },
        headers: {},
      })
      setTokens('oldAcc', 'oldRef')
      const token = await refreshTokens()
      expect(token).toBe('newAcc')
      expect(axiosPost).toHaveBeenCalledWith(
        `${constants.API_BASE_URL}/auth/refresh`,
        { refresh_token: 'oldRef' },
        { withCredentials: false, timeout: 10000 },
      )
      expect(getAccessToken()).toBe('newAcc')
    })

    it('queues concurrent refreshes and rotates both callers', async () => {
      let resolvePost: (v: unknown) => void
      axiosPost.mockReturnValue(
        new Promise((res) => { resolvePost = res }),
      )
      setTokens('oldAcc', 'oldRef')

      const p1 = refreshTokens()
      const p2 = refreshTokens()
      expect(axiosPost).toHaveBeenCalledTimes(1)

      resolvePost!({ data: { access_token: 'rotated', refresh_token: 'rotatedRef' }, headers: {} })
      await expect(p1).resolves.toBe('rotated')
      await expect(p2).resolves.toBe('rotated')
    })

    it('rejects queued callers when the refresh fails', async () => {
      let rejectPost: (e: unknown) => void
      axiosPost.mockReturnValue(
        new Promise((_, rej) => { rejectPost = rej }),
      )
      setTokens('oldAcc', 'oldRef')

      const p1 = refreshTokens()
      const p2 = refreshTokens()
      rejectPost!(new Error('network down'))

      await expect(p1).rejects.toThrow('network down')
      await expect(p2).rejects.toThrow('network down')
    })

    it('uses the cookie-mode refresh request shape', async () => {
      process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'true'
      axiosPost.mockResolvedValue({
        data: { access_token: 'newAcc', refresh_token: null },
        headers: {},
      })
      const token = await refreshTokens()
      expect(token).toBe('newAcc')
      expect(axiosPost).toHaveBeenCalledWith(
        `${constants.API_BASE_URL}/auth/refresh`,
        {},
        { withCredentials: true, timeout: 10000 },
      )
    })
  })

  describe('fetchWithAuth', () => {
    beforeEach(() => {
      fetchMock = vi.fn()
      vi.stubGlobal('fetch', fetchMock)
      class FakeHeaders implements Headers {
        private m = new Map<string, string>()
        constructor(init?: HeadersInit | Record<string, unknown>) {
          if (init) {
            if (Array.isArray(init) || init instanceof Map) {
              for (const [k, v] of init as Iterable<[string, string]>) this.m.set(String(k).toLowerCase(), String(v))
            }
          }
        }
        set(k: string, v: string) { this.m.set(String(k).toLowerCase(), String(v)) }
        get(k: string) { return this.m.get(String(k).toLowerCase()) ?? null }
        has(k: string) { return this.m.has(String(k).toLowerCase()) }
        getSetCookie(): string[] { return [] }
        append(): void {}
        delete(): void {}
        forEach(): void {}
        entries(): IterableIterator<[string, string]> { return this.m.entries() }
        keys(): IterableIterator<string> { return this.m.keys() }
        values(): IterableIterator<string> { return this.m.values() }
        [Symbol.iterator]() { return this.m.entries() }
      }
      vi.stubGlobal('Headers', FakeHeaders)
    })

    it('attaches a bearer token when available', async () => {
      setTokens('acc', 'ref')
      fetchMock.mockResolvedValue({ status: 200 })
      const res = await fetchWithAuth('/books/1', { method: 'GET' })
      expect(res.status).toBe(200)
      const [, init] = fetchMock.mock.calls[0] as [string, { headers: Headers }]
      expect(init.headers.get('Authorization')).toBe('Bearer acc')
    })

    it('retries a 401 with a fresh token once', async () => {
      axiosPost.mockResolvedValue({
        data: { access_token: 'fresh', refresh_token: 'freshRef' },
        headers: {},
      })
      setTokens('acc', 'accRef')
      fetchMock
        .mockResolvedValueOnce({ status: 401 })
        .mockResolvedValueOnce({ status: 200 })
      const res = await fetchWithAuth('/x', {})
      expect(res.status).toBe(200)
      expect(axiosPost).toHaveBeenCalledTimes(1)
      const secondCall = fetchMock.mock.calls[1] as [string, { headers: Headers }]
      expect(secondCall[1].headers.get('Authorization')).toBe('Bearer fresh')
    })

    it('throws an ApiError when refresh fails during a 401 retry', async () => {
      setTokens('acc', 'accRef')
      axiosPost.mockRejectedValue(new Error('boom'))
      fetchMock.mockResolvedValue({ status: 401 })
      await expect(fetchWithAuth('/x', {})).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
    })

    it('does not retry a 429 beyond RATE_LIMIT.MAX_RETRIES', async () => {
      fetchMock.mockResolvedValue({ status: 429 })
      const res = await fetchWithAuth('/x', { _retryCount: 3 })
      expect(res.status).toBe(429)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('times out a slow call after the configured timeoutMs', async () => {
      vi.useFakeTimers()
      fetchMock.mockImplementation(
        () => new Promise<Response>((_, reject) => {
          // The mock never resolves; only the timeout abort rejects it.
          vi.mocked(fetchMock).mock.calls[0][1]?.signal?.addEventListener(
            'abort',
            () => reject(new DOMException('Aborted', 'AbortError')),
          )
        }),
      )
      const pending = fetchWithAuth('/slow', { timeoutMs: 1000 })
      await vi.advanceTimersByTimeAsync(999)
      let settled = false
      pending.then(() => { settled = true }, () => { settled = true })
      await Promise.resolve()
      expect(settled).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      await expect(pending).rejects.toBeTruthy()
    })

    it('gives FormData uploads the longer 120s default timeout', async () => {
      vi.useFakeTimers()
      fetchMock.mockImplementation(
        () => new Promise<Response>((_, reject) => {
          vi.mocked(fetchMock).mock.calls[0][1]?.signal?.addEventListener(
            'abort',
            () => reject(new DOMException('Aborted', 'AbortError')),
          )
        }),
      )
      const pending = fetchWithAuth('/upload', { method: 'POST', body: new FormData() })
      let settled = false
      pending.then(() => { settled = true }, () => { settled = true })

      await vi.advanceTimersByTimeAsync(FETCH_TIMEOUT_MS)
      await Promise.resolve()
      expect(settled).toBe(false)

      await vi.advanceTimersByTimeAsync(UPLOAD_TIMEOUT_MS - FETCH_TIMEOUT_MS)
      await expect(pending).rejects.toBeTruthy()
    })

    it('respects an external abort signal before the timeout fires', async () => {
      vi.useFakeTimers()
      fetchMock.mockImplementation(
        () => new Promise<Response>((_, reject) => {
          vi.mocked(fetchMock).mock.calls[0][1]?.signal?.addEventListener(
            'abort',
            () => reject(new DOMException('Aborted', 'AbortError')),
          )
        }),
      )
      const controller = new AbortController()
      const pending = fetchWithAuth('/stream', { signal: controller.signal, timeoutMs: 30_000 })
      controller.abort()
      await expect(pending).rejects.toBeTruthy()
    })
  })

  describe('axios request interceptor', () => {
    it('injects the bearer token', () => {
      setTokens('acc', 'ref')
      const config = { headers: new Map(), method: 'post' }
      const out = requestOk(config)
      expect(out.headers.Authorization).toBe('Bearer acc')
    })

    it('R10: never attaches a CSRF header — mutations rely on the bearer only', () => {
      setTokens('acc', 'ref')
      process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'true'
      const config = { headers: new Map(), method: 'post' }
      const out = requestOk(config)
      expect(out.headers.Authorization).toBe('Bearer acc')
      const lower = [...(out.headers as Map<string, string>).keys()].map((k) => String(k).toLowerCase())
      // A cross-site attacker cannot set Authorization ⇒ no CSRF token needed.
      expect(lower.some((k) => k.includes('csrf'))).toBe(false)
    })

    it('leaves config untouched when no token exists', () => {
      const config = { headers: new Map(), method: 'get' }
      const out = requestOk(config)
      expect(out.headers.Authorization).toBeUndefined()
    })

    it('rejects on request interceptor errors', async () => {
      await expect(requestErr(new Error('bad'))).rejects.toThrow('bad')
    })
  })

  describe('axios response interceptor', () => {
    it('rejects when the failed request has no config', async () => {
      await expect(responseErr(httpError(500, {}, undefined))).rejects.toBeDefined()
    })

    it('rejects a 401 with the original error when no auth header was sent', async () => {
      await expect(responseErr(httpError(401, {}, {}))).rejects.toMatchObject({
        status: 401,
        code: 'UNAUTHENTICATED',
      })
    })

    it('forces logout on a revoked TOKEN_INVALID token', async () => {
      let loggedOut = false
      window.addEventListener('auth:logout', () => { loggedOut = true })
      const err = httpError(
        401,
        { code: 'TOKEN_INVALID' },
        { headers: { Authorization: 'Bearer acc' } },
      )
      setTokens('acc', 'ref')
      await expect(responseErr(err)).rejects.toMatchObject({ code: 'TOKEN_INVALID' })
      expect(loggedOut).toBe(true)
    })

    it('retries a 401 once with a rotated token when an auth header existed', async () => {
      axiosPost.mockResolvedValue({
        data: { access_token: 'rotated', refresh_token: 'rRef' },
        headers: {},
      })
      setTokens('acc', 'ref')
      axiosInstance.__next = (config: { headers: { Authorization: string } }) => {
        calledWith = config
        return Promise.resolve({ status: 200, data: 'ok' })
      }
      let calledWith: { headers: { Authorization: string } } | undefined
      const config = { headers: { Authorization: 'Bearer acc' } }
      const out = await responseErr(httpError(401, {}, config))
      expect(out).toMatchObject({ status: 200 })
      expect(calledWith).toBeDefined()
      expect(calledWith!.headers.Authorization).toBe('Bearer rotated')
    })

    it('forces logout when refresh fails during an interceptor 401 retry', async () => {
      axiosPost.mockRejectedValue(new Error('boom'))
      let loggedOut = false
      window.addEventListener('auth:logout', () => { loggedOut = true })
      const config = { headers: { Authorization: 'Bearer acc' } }
      setTokens('acc', 'ref')
      await expect(responseErr(httpError(401, {}, config))).rejects.toMatchObject({
        code: 'UNAUTHENTICATED',
      })
      expect(loggedOut).toBe(true)
    })

    it('retries a bare 429 with backoff and succeeds', async () => {
      vi.useFakeTimers()
      let retriedWith: unknown
      axiosInstance.__next = (config: unknown) => {
        retriedWith = config
        return Promise.resolve({ status: 200, data: 'ok' })
      }
      const config = { url: '/x', _retryCount: 0 }
      const pending = responseErr(httpError(429, {}, config))
      await vi.advanceTimersByTimeAsync(1000)
      await expect(pending).resolves.toMatchObject({ status: 200 })
      expect(retriedWith).toEqual({ url: '/x', _retryCount: 1 })
    })

    it('rejects a 429 with a metadata code without retrying', async () => {
      const config = { url: '/x' }
      await expect(
        responseErr(httpError(429, { detail: { code: 'RATE_LIMITED' } }, config)),
      ).rejects.toMatchObject({ code: 'RATE_LIMITED' })
    })

    it('exhausts 429 retries when retry count matches the cap', async () => {
      const config = { url: '/x', _retryCount: constants.RATE_LIMIT.MAX_RETRIES }
      await expect(
        responseErr(httpError(429, {}, config)),
      ).rejects.toMatchObject({ code: 'RATE_LIMITED' })
    })

    it('maps HTTP status codes and error codes to ApiError', async () => {
      const cases: Array<[number, unknown, string]> = [
        [0, {}, 'NETWORK_ERROR'],
        [400, { code: 'UNAUTHENTICATED' }, 'UNAUTHENTICATED'],
        [400, { code: 'TOKEN_EXPIRED' }, 'TOKEN_EXPIRED'],
        [400, { code: 'TOKEN_INVALID' }, 'TOKEN_INVALID'],
        [400, { code: 'VERIFICATION_REQUIRED' }, 'VERIFICATION_REQUIRED'],
        [400, { code: 'QUOTA_EXCEEDED' }, 'QUOTA_EXCEEDED'],
        [400, { code: 'RATE_LIMITED' }, 'RATE_LIMITED'],
        [400, { code: 'INVALID_INPUT' }, 'INVALID_INPUT'],
        [400, { code: 'UNAVAILABLE' }, 'UNAVAILABLE'],
        [400, { code: 'INTERNAL' }, 'INTERNAL'],
        [400, { code: 'NETWORK_ERROR' }, 'NETWORK_ERROR'],
        [400, { code: 'UNKNOWN_CODE' }, 'INVALID_INPUT'],
        [403, {}, 'PERMISSION_DENIED'],
        [404, {}, 'NOT_FOUND'],
        [409, {}, 'CONFLICT'],
        [422, {}, 'VALIDATION_ERROR'],
        [500, {}, 'INTERNAL'],
        [503, {}, 'UNAVAILABLE'],
        [599, {}, 'INTERNAL'],
      ]
      for (const [status, data, expectedCode] of cases) {
        await expect(responseErr(httpError(status, data, {}))).rejects.toMatchObject({
          code: expectedCode,
          status,
        })
      }
    })

    it('extracts nested detail objects for the code and message', async () => {
      const err = httpError(418, { detail: { detail: 'inner message', code: 'QUOTA_EXCEEDED' } }, {})
      await expect(responseErr(err)).rejects.toMatchObject({
        code: 'QUOTA_EXCEEDED',
        status: 418,
      })
      await expect(responseErr(err)).rejects.toHaveProperty('message', 'inner message')
    })
  })

  // R4-05: a duplicate /auth/refresh used to sign the user out mid-read. The
  // backend rotates the refresh token on every use, so a refresh that lost the
  // rotation race is answered 401 TOKEN_INVALID — which the client read as
  // "your session is invalid". These lock both halves of the fix down: the race
  // is no longer produced, and when one still happens it is not fatal.
  describe('R4-05 refresh-rotation race', () => {
    function watchLogout() {
      const seen = { value: false }
      const handler = () => { seen.value = true }
      window.addEventListener('auth:logout', handler)
      return { seen, dispose: () => window.removeEventListener('auth:logout', handler) }
    }

    it('discards a refresh that was orphaned by a logout instead of adopting it', async () => {
      let resolvePost: (v: unknown) => void
      axiosPost.mockReturnValue(new Promise((res) => { resolvePost = res }))
      setTokens('old-at', 'old-ref')

      const inFlight = refreshTokens().catch((e: unknown) => e)
      // A logout/clear lands while the refresh is still on the wire.
      clearTokens()
      resolvePost!({ data: { access_token: 'ghost-at', refresh_token: 'ghost-rt' }, headers: {} })

      // The backend did issue a token pair, but it belongs to a session that no
      // longer exists — adopting it would silently undo the logout.
      await expect(inFlight).resolves.toMatchObject({ code: 'UNAUTHENTICATED' })
      expect(getAccessToken()).toBeNull()
      expect(getRefreshToken()).toBeNull()
    })

    it('an orphaned refresh cannot release the lock a newer refresh owns', async () => {
      let resolveFirst: (v: unknown) => void
      let resolveSecond: (v: unknown) => void
      axiosPost.mockReturnValueOnce(new Promise((res) => { resolveFirst = res }))
      axiosPost.mockReturnValueOnce(new Promise((res) => { resolveSecond = res }))

      setTokens('old-at', 'old-ref')
      const orphaned = refreshTokens().catch((e: unknown) => e)
      clearTokens() // releases the lock while refresh #1 is still in flight

      setTokens('acc2', 'ref-2')
      const second = refreshTokens()

      // Refresh #1 settles late. It is orphaned, so it must neither install its
      // tokens nor knock refresh #2 out of its critical section.
      resolveFirst!({ data: { access_token: 'ghost', refresh_token: 'ghost-ref' }, headers: {} })
      await orphaned
      expect(getAccessToken()).toBe('acc2')
      expect(axiosPost).toHaveBeenCalledTimes(2)

      // A third caller must still queue behind #2 instead of starting a third
      // POST — i.e. #2's lock survived the orphaned caller's finally block.
      const queued = refreshTokens()
      expect(axiosPost).toHaveBeenCalledTimes(2)

      resolveSecond!({ data: { access_token: 'acc3', refresh_token: 'ref-3' }, headers: {} })
      await expect(second).resolves.toBe('acc3')
      await expect(queued).resolves.toBe('acc3')
      expect(axiosPost).toHaveBeenCalledTimes(2)
    })

    it('retries on the rotated token instead of logging out when TOKEN_INVALID is a lost race', async () => {
      const { seen, dispose } = watchLogout()
      const rotated = makeToken({ exp: Math.floor(Date.now() / 1000) + 900 })
      // A concurrent refresh already installed a fresh, valid access token.
      setTokens(rotated, 'ref-new')
      let retriedWith: any
      axiosInstance.__next = (config: unknown) => {
        retriedWith = config
        return Promise.resolve({ status: 200, data: 'ok' })
      }

      const config = { headers: { Authorization: 'Bearer stale-at' } }
      await expect(
        responseErr(httpError(401, { code: 'TOKEN_INVALID' }, config)),
      ).resolves.toMatchObject({ status: 200 })

      expect(retriedWith.headers.Authorization).toBe(`Bearer ${rotated}`)
      expect(seen.value).toBe(false)
      dispose()
    })

    it('still forces logout on a genuine TOKEN_INVALID revocation', async () => {
      const { seen, dispose } = watchLogout()
      // Same token the request carried, and it is expired: nothing rotated, so
      // this really is a dead session and must still be torn down.
      const revoked = makeToken({ exp: Math.floor(Date.now() / 1000) - 60 })
      setTokens(revoked, 'ref')

      const config = { headers: { Authorization: `Bearer ${revoked}` } }
      await expect(
        responseErr(httpError(401, { code: 'TOKEN_INVALID' }, config)),
      ).rejects.toMatchObject({ code: 'TOKEN_INVALID' })

      expect(seen.value).toBe(true)
      dispose()
    })

    it('retries on the rotated token when /auth/refresh itself answers TOKEN_INVALID', async () => {
      const { seen, dispose } = watchLogout()
      const stale = makeToken({ exp: Math.floor(Date.now() / 1000) - 60 })
      const rotated = makeToken({ exp: Math.floor(Date.now() / 1000) + 900 })
      setTokens(stale, 'ref-stale')
      // Our refresh loses the rotation race because a concurrent one rotates
      // the token pair first, then the backend rejects the now-stale attempt.
      axiosPost.mockImplementationOnce(async () => {
        setTokens(rotated, 'ref-rotated')
        throw new Error('401 TOKEN_INVALID')
      })
      let retriedWith: any
      axiosInstance.__next = (config: unknown) => {
        retriedWith = config
        return Promise.resolve({ status: 200, data: 'ok' })
      }

      const config = { headers: { Authorization: `Bearer ${stale}` } }
      await expect(responseErr(httpError(401, {}, config))).resolves.toMatchObject({
        status: 200,
      })

      expect(retriedWith.headers.Authorization).toBe(`Bearer ${rotated}`)
      expect(seen.value).toBe(false)
      dispose()
    })
  })
})