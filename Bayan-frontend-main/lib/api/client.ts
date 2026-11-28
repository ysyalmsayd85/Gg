'use client'

import axios, {
  AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios'
import { ApiError, ErrorCode } from '@/lib/types/api'
import { API_BASE_URL, RATE_LIMIT, TOKEN_STORE, isRefreshCookieEnabled } from './constants'
import { decodeJwtPayload } from '@/lib/utils/jwt'
import { onRefreshStart, onRefreshEnd } from './refresh-instrumentation'

interface RetryableRequestConfig extends AxiosRequestConfig {
  _retry?: boolean
  _retryCount?: number
}

interface ErrorBody {
  detail?: string | { detail?: string; code?: string }
  code?: string
}

let isRefreshing = false
// R4-05: identity of the refresh invocation that currently owns the lock.
// `isRefreshing` alone cannot say *who* holds it, so a clearTokens() that ran
// while some other call's refresh was still in flight used to reset the flag
// and let a second POST /auth/refresh start. The backend rotates the refresh
// token on every use, so the second POST carried an already-rotated token,
// lost the rotation race, came back 401 TOKEN_INVALID — and the client read
// that as "your session is invalid" and signed the user out mid-read.
// Only the owner may release the lock.
let refreshOwner: symbol | null = null
// R4-05: bumped by every clearTokens(). A refresh that was already in flight
// when the epoch moved is orphaned: its (perfectly valid) response describes a
// session that no longer exists, so it must be discarded rather than adopted —
// otherwise a late refresh response silently resurrects a logged-out session.
let sessionEpoch = 0
let failedQueue: Array<{
  resolve: (token: string) => void
  reject: (error: unknown) => void
}> = []

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach((prom) => {
    if (token) {
      prom.resolve(token)
    } else {
      prom.reject(error)
    }
  })
  failedQueue = []
}

// ---- Cross-tab token coordination (2.3.1 + T4.1) ----
// T4.1: when one tab refreshes tokens, the backend ROTATES the refresh token.
// The rotated tokens travel in the BroadcastChannel payload so sibling tabs
// adopt them. (BroadcastChannel is same-origin only, so the payload cannot be
// read by cross-origin frames.) The previous approach — a bare signal telling
// siblings to re-read their own sessionStorage — left every sibling holding
// the pre-rotation token, which the backend then rejects as reuse.
let authChannel: BroadcastChannel | null = null
function getAuthChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined') return null
  if (!authChannel) {
    try {
      authChannel = new BroadcastChannel('bayan-auth')
      authChannel.onmessage = (ev) => {
        if (ev.data?.type !== 'tokens-refreshed') return
        if (typeof ev.data.accessToken === 'string' && ev.data.accessToken) {
          _inMemoryAccessToken = ev.data.accessToken
        } else {
          _inMemoryAccessToken = null
        }
        if (typeof ev.data.refreshToken === 'string' && ev.data.refreshToken) {
          _inMemoryRefreshToken = ev.data.refreshToken
          // Mirror into this tab's sessionStorage so a reload here keeps the
          // latest rotation instead of resurrecting a stale token. In cookie
          // mode (NEXT_PUBLIC_AUTH_REFRESH_COOKIE=true) the refresh token is
          // httpOnly and never reaches JS, so we must NOT persist it here.
          if (!isRefreshCookieEnabled()) {
            TOKEN_STORE.setRefresh(ev.data.refreshToken)
          }
        } else {
          // Legacy bare signal (or cookie mode): clear access to force a
          // 401 → refresh on next call and adopt whatever our own storage
          // already holds.
          _inMemoryAccessToken = null
          _inMemoryRefreshToken = TOKEN_STORE.getRefresh()
        }
      }
    } catch {
      // BroadcastChannel not supported — cross-tab sync disabled
    }
  }
  return authChannel
}

function broadcastTokensRefreshed(accessToken: string, refreshToken: string | null) {
  const ch = getAuthChannel()
  if (ch) {
    try {
      ch.postMessage({ type: 'tokens-refreshed', accessToken, refreshToken })
    } catch {
      // channel closed
    }
  }
}

// T4.1: subscribe eagerly on the client so this tab hears sibling refreshes
// from the start — a lazily-created channel would miss broadcasts until this
// tab's own first refresh happened.
if (typeof window !== 'undefined') {
  getAuthChannel()
}

// ---- Token accessors (C-008: In-memory only, no localStorage) ----

let _inMemoryAccessToken: string | null = null
let _inMemoryRefreshToken: string | null = null

function getAccessToken(): string | null {
  return _inMemoryAccessToken
}

function getRefreshToken(): string | null {
  return _inMemoryRefreshToken
}

function setTokens(accessToken: string, refreshToken: string | null) {
  _inMemoryAccessToken = accessToken
  // V-001 (5.6): in httpOnly-cookie mode the refresh token never reaches JS —
  // the browser holds it in the httpOnly bayan_refresh cookie scoped to
  // /auth/refresh. Only the legacy interim transport (explicit opt-out) keeps
  // it in memory and mirrors it to sessionStorage.
  _inMemoryRefreshToken = isRefreshCookieEnabled() ? null : refreshToken
  if (refreshToken && !isRefreshCookieEnabled()) {
    TOKEN_STORE.setRefresh(refreshToken)
  }
}

function clearTokens() {
  // R4-05: orphan any refresh that is still in flight. Its response belongs to
  // the session we are clearing right now, so it must not be adopted.
  sessionEpoch++
  _inMemoryAccessToken = null
  _inMemoryRefreshToken = null
  TOKEN_STORE.removeUser()
  TOKEN_STORE.removeRefresh()
  // L-9: never leave refresh-attempt requests queued behind a lock that can no
  // longer be resolved — reject them now and drop the refresh lock so nothing
  // hangs (and a future refresh still works) after logout/clear. The lock is
  // still dropped here so a refresh that never settles cannot wedge the client
  // forever; the orphaned caller simply loses the right to release the lock
  // (see refreshOwner), so it cannot tear down whoever holds it next.
  isRefreshing = false
  processQueue(
    new ApiError(ErrorCode.UNAUTHENTICATED, 401, 'Session cleared. Please log in again.'),
    null,
  )
}

// JWT decoding lives in lib/utils/jwt.ts (shared with Google credential checks)

/**
 * Returns true if the access token is still valid (not expired).
 * Used by checkAuthState to avoid unconditionally rotating on mount.
 */
export function isAccessTokenValid(): boolean {
  const token = getAccessToken()
  if (!token) return false
  const payload = decodeJwtPayload(token)
  if (!payload || typeof payload.exp !== 'number') return false
  // Add 10-second buffer to avoid edge-case races
  return payload.exp * 1000 > Date.now() + 10_000
}

/**
 * Returns true if both access and refresh tokens exist in memory.
 */
export function hasStoredTokens(): boolean {
  return !!getAccessToken() && !!getRefreshToken()
}

// ---- Single source of truth for token refresh (2.1.1 + 2.3.1) ----
// This is the ONLY function that calls POST /auth/refresh.
// All other code paths MUST call this instead of refreshing independently.

const REFRESH_TIMEOUT_MS = 10_000
const MAX_FAILED_QUEUE = 50

async function refreshTokens(): Promise<string> {
  onRefreshStart('interceptor')

  // If a refresh is already in progress, queue this request instead of
  // starting a concurrent one (prevents token reuse / race conditions
  // when checkAuthState and the Axios interceptor both call refresh).
  if (isRefreshing) {
    // H-006: cap the queue to prevent unbounded growth when the refresh
    // endpoint hangs — once the limit is hit reject immediately so callers
    // don't stall forever.
    if (failedQueue.length >= MAX_FAILED_QUEUE) {
      throw new ApiError(ErrorCode.UNAVAILABLE, 503, 'Token refresh queue full. Please reload.')
    }
    return new Promise((resolve, reject) => {
      failedQueue.push({
        resolve: (token: string) => resolve(token),
        reject,
      })
    })
  }

  const refreshToken = getRefreshToken()
  if (!refreshToken && !isRefreshCookieEnabled()) {
    onRefreshEnd('interceptor', 'failure')
    throw new ApiError(ErrorCode.UNAUTHENTICATED, 401, 'No refresh token available')
  }

  const owner = Symbol('refresh-owner')
  refreshOwner = owner
  const epochAtStart = sessionEpoch
  isRefreshing = true

  try {
    // T4.1 [BE]: in cookie mode the refresh token travels in an httpOnly,
    // SameSite=strict cookie scoped to /auth/refresh — the request body
    // carries no token material and the browser attaches the cookie.
    // Interim mode (default): refresh token posted in the body.
    // H-006: a timeout prevents the request from hanging indefinitely — if
    // the endpoint does not respond within 10 s the refresh attempt is
    // abandoned, the queued callers are rejected, and they surface a
    // re-login prompt to the user.
    const timeoutConfig = { timeout: REFRESH_TIMEOUT_MS }
    const response = isRefreshCookieEnabled()
      ? await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          {},
          { withCredentials: true, ...timeoutConfig },
        )
      : await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          { refresh_token: refreshToken },
          { withCredentials: false, ...timeoutConfig },
        )

    const { access_token, refresh_token } = response.data
    // R4-05: a logout/clear landed while this refresh was in flight. The
    // backend happily issued a new token pair, but adopting it would undo the
    // logout, so drop it and fail the queued callers instead.
    if (sessionEpoch !== epochAtStart) {
      throw new ApiError(
        ErrorCode.UNAUTHENTICATED,
        401,
        'Session was cleared while refreshing. Please log in again.',
      )
    }
    setTokens(access_token, refresh_token ?? null)
    // T4.1: hand the rotated tokens to sibling tabs (see getAuthChannel).
    broadcastTokensRefreshed(access_token, refresh_token ?? null)
    onRefreshEnd('interceptor', 'success')
    processQueue(null, access_token)
    return access_token
  } catch (err) {
    onRefreshEnd('interceptor', 'failure')
    processQueue(err, null)
    throw err
  } finally {
    // R4-05: release the lock only if we still own it. If a clearTokens() ran
    // mid-flight and a newer refresh has since taken the lock, the orphaned
    // caller must not knock the new owner out of its critical section.
    if (refreshOwner === owner) {
      refreshOwner = null
      isRefreshing = false
    }
  }
}

// Export for use by auth-store (checkAuthState) and chat (401 recovery).
// Other modules MUST NOT call /auth/refresh directly.
export { refreshTokens }

// C-008: Export token accessors for external modules (auth-store, tests)
export { getAccessToken, getRefreshToken, setTokens, clearTokens }

// ---- R13: SW replay token handshake ----
// The service worker replays queued offline progress even after the tab is
// closed. Its stored access token is short-lived (15-minute JWT); once it has
// expired the SW asks the main thread for a fresh bearer. The main thread owns
// the /auth/refresh flow (refreshTokens above), so a refresh token is never
// stored in IndexedDB nor handed to the service worker — the reply carries only
// a short-lived access token (or null when the session can no longer be
// refreshed, in which case the SW keeps the record queued for a later attempt).
let swTokenHandshakeRegistered = false
function registerSwTokenHandshake() {
  if (swTokenHandshakeRegistered) return
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  swTokenHandshakeRegistered = true
  navigator.serviceWorker.addEventListener('message', async (event: MessageEvent) => {
    const data = event.data as { type?: string } | null
    if (!data || data.type !== 'bayan-token-request') return
    let token = isAccessTokenValid() ? getAccessToken() : null
    if (!token) {
      try {
        token = await refreshTokens()
      } catch {
        token = null
      }
    }
    if (event.source && 'postMessage' in event.source) {
      try {
        ;(event.source as MessagePort).postMessage({ type: 'bayan-token-response', token })
      } catch {
        // message source is gone — the SW will keep the record queued
      }
    }
  })
}

if (typeof window !== 'undefined') {
  registerSwTokenHandshake()
}

export { registerSwTokenHandshake }

/**
 * Wraps `fetch` with Authorization header and automatic 401 → token refresh retry.
 * This is the ONLY alternative code path that should call refreshTokens — it
 * ensures streaming endpoints (chat, SSE) share the same token refresh logic
 * as the Axios interceptor.
 */
export const FETCH_TIMEOUT_MS = 30_000
export const UPLOAD_TIMEOUT_MS = 120_000

export async function fetchWithAuth(
  url: string,
  init: RequestInit & { _retry?: boolean; _retryCount?: number; timeoutMs?: number } = {},
): Promise<Response> {
  const { timeoutMs, _retry, _retryCount, ...restInit } = init
  // L-8: uploads (multipart bodies) can legitimately take far longer than a
  // JSON call — 120s vs 30s, overridable per call via `timeoutMs`.
  const isUpload =
    restInit.method === 'POST' &&
    typeof FormData !== 'undefined' &&
    restInit.body instanceof FormData
  const timeout = timeoutMs ?? (isUpload ? UPLOAD_TIMEOUT_MS : FETCH_TIMEOUT_MS)

  // Abort on a hard deadline while still honoring an external `signal` (chat
  // streaming cancellation); whichever fires first wins.
  const controller = new AbortController()
  const onExternalAbort = () => controller.abort()
  const externalSignal = restInit.signal
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort()
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true })
  }
  const timer = setTimeout(() => controller.abort(), timeout)

  try {
    const token = getAccessToken()
    const headers = new Headers(restInit.headers)
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    const requestInit = { ...restInit, headers, signal: controller.signal }
    const response = await fetch(url, requestInit)

    if (response.status === 401 && !_retry) {
      try {
        const newAccessToken = await refreshTokens()
        headers.set('Authorization', `Bearer ${newAccessToken}`)
        return fetch(url, { ...requestInit, headers, _retry: true } as RequestInit)
      } catch {
        throw new ApiError(ErrorCode.UNAUTHENTICATED, 401, 'Session expired')
      }
    }

    if (response.status === 429 && !_retry) {
      const retryCount = _retryCount ?? 0
      if (retryCount < RATE_LIMIT.MAX_RETRIES) {
        const delay = RATE_LIMIT.BASE_DELAY_MS * Math.pow(2, retryCount)
        await new Promise((resolve) => setTimeout(resolve, delay))
        return fetchWithAuth(url, { ...requestInit, _retryCount: retryCount + 1, timeoutMs: timeout })
      }
    }

    return response
  } finally {
    clearTimeout(timer)
    externalSignal?.removeEventListener('abort', onExternalAbort)
  }
}

/**
 * Reset transient auth state (for tests only).
 * Clears the refresh lock and queued requests.
 */
export function resetAuthState() {
  isRefreshing = false
  refreshOwner = null
  sessionEpoch++
  failedQueue = []
}

// ---- Error mapping ----

function mapHttpError(status: number, code?: string, message?: string): ApiError {
  switch (code) {
    case ErrorCode.UNAUTHENTICATED:
      return new ApiError(ErrorCode.UNAUTHENTICATED, status, message || 'Authentication failed')
    case ErrorCode.TOKEN_EXPIRED:
      return new ApiError(ErrorCode.TOKEN_EXPIRED, status, message || 'Token expired')
    case ErrorCode.TOKEN_INVALID:
      return new ApiError(ErrorCode.TOKEN_INVALID, status, message || 'Token invalid')
    case ErrorCode.VERIFICATION_REQUIRED:
      return new ApiError(ErrorCode.VERIFICATION_REQUIRED, status, message || 'Email verification required')
    case ErrorCode.QUOTA_EXCEEDED:
      return new ApiError(ErrorCode.QUOTA_EXCEEDED, status, message || 'Quota exceeded')
    case ErrorCode.RATE_LIMITED:
      return new ApiError(ErrorCode.RATE_LIMITED, status, message || 'Rate limited')
    case ErrorCode.INVALID_INPUT:
      return new ApiError(ErrorCode.INVALID_INPUT, status, message || 'Invalid input')
    case ErrorCode.UNAVAILABLE:
      return new ApiError(ErrorCode.UNAVAILABLE, status, message || 'Service unavailable')
    case ErrorCode.INTERNAL:
      return new ApiError(ErrorCode.INTERNAL, status, message || 'Internal error')
    case ErrorCode.NETWORK_ERROR:
      return new ApiError(ErrorCode.NETWORK_ERROR, status, message || 'Network error')
  }
  switch (status) {
    case 0:
      return new ApiError(ErrorCode.NETWORK_ERROR, 0, message || 'No response from server')
    case 400:
      return new ApiError(ErrorCode.INVALID_INPUT, status, message || 'Invalid input')
    case 401:
      return new ApiError(ErrorCode.UNAUTHENTICATED, status, message || 'Unauthorized')
    case 403:
      return new ApiError(ErrorCode.PERMISSION_DENIED, status, message || 'Permission denied')
    case 404:
      return new ApiError(ErrorCode.NOT_FOUND, status, message || 'Resource not found')
    case 409:
      return new ApiError(ErrorCode.CONFLICT, status, message || 'Duplicate resource')
    case 422:
      return new ApiError(ErrorCode.VALIDATION_ERROR, status, message || 'Validation error')
    case 429:
      return new ApiError(ErrorCode.RATE_LIMITED, status, message || 'Rate limited')
    case 500:
      return new ApiError(ErrorCode.INTERNAL, status, message || 'Internal error')
    case 503:
      return new ApiError(ErrorCode.UNAVAILABLE, status, message || 'Service unavailable')
    default:
      return new ApiError(ErrorCode.INTERNAL, status, message || `HTTP ${status}: Unknown error`)
  }
}

// ---- Axios instance ----

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  withCredentials: false,
  headers: {
    'Content-Type': 'application/json',
  },
})

/** The bearer token a request was actually sent with, or null if it carried none. */
function bearerOf(headers: unknown): string | null {
  const raw =
    (headers as { Authorization?: unknown } | undefined)?.Authorization ??
    (headers as { authorization?: unknown } | undefined)?.authorization
  if (typeof raw !== 'string' || !raw.startsWith('Bearer ')) return null
  return raw.slice('Bearer '.length)
}

/**
 * R4-05: true when a concurrent refresh already rotated the session underneath
 * this request. The backend rotates the refresh token on every use, so a second
 * refresh presenting the same token loses the rotation race and is answered
 * `401 TOKEN_INVALID` — even though the session is completely healthy. The only
 * thing that distinguishes that from a genuine revocation is that we now hold a
 * *different*, still-valid access token than the one the request carried.
 *
 * A real revocation never satisfies this: the winning refresh is the only thing
 * that installs a new token, so if we hold no fresh valid token, TOKEN_INVALID
 * still means "log out".
 */
function sessionWasRotatedUnderneath(sentToken: string | null): boolean {
  const current = getAccessToken()
  if (!current) return false
  if (sentToken !== null && current === sentToken) return false
  return isAccessTokenValid()
}

/**
 * Retry a request once with whatever access token we hold now. Used to recover
 * from a lost rotation race instead of tearing down a live session.
 */
function retryWithCurrentToken(originalRequest: RetryableRequestConfig) {
  originalRequest._retry = true
  const current = getAccessToken()
  if (current && originalRequest.headers) {
    originalRequest.headers.Authorization = `Bearer ${current}`
  }
  return apiClient(originalRequest)
}

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken()
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    // R10: no CSRF header is attached anywhere. All mutations authenticate via
    // the Authorization: Bearer header carried by JS (not ambient cookies), so
    // a cross-site submission cannot reproduce the credentialed request — there
    // is no CSRF surface. The httpOnly bayan_refresh cookie is SameSite=Strict
    // and only ever sent to /auth/*; it authorizes no mutating endpoint.
    return config
  },
  (error) => Promise.reject(error),
)

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ErrorBody>) => {
    const originalRequest = error.config as RetryableRequestConfig

    if (!originalRequest) {
      return Promise.reject(error)
    }

    const status = error.response?.status || 0
    const data = error.response?.data
    const nestedDetail = data?.detail
    const code = typeof nestedDetail === 'object' && nestedDetail !== null
      ? nestedDetail.code
      : data?.code
    const detail = typeof nestedDetail === 'object' && nestedDetail !== null
      ? nestedDetail.detail
      : typeof nestedDetail === 'string'
        ? nestedDetail
        : undefined

    if (status === 401 && !originalRequest._retry) {
      // Don't attempt refresh on public auth endpoints that had no auth token.
      // This preserves the original error (e.g. wrong credentials on login)
      // instead of replacing it with "Session expired".
      const requestToken = bearerOf(originalRequest.headers)
      const hadAuthHeader = !!(
        originalRequest.headers?.Authorization
        || originalRequest.headers?.authorization
      )
      const isPublicAuthEndpoint = typeof originalRequest.url === 'string'
        && originalRequest.url.startsWith('/auth/')
      if (!hadAuthHeader && isPublicAuthEndpoint) {
        return Promise.reject(mapHttpError(status, code, detail))
      }

      // TOKEN_INVALID means the token is revoked, malformed, or reused —
      // refreshing won't help, so the session is genuinely over. The one
      // exception is R4-05: a concurrent refresh that lost the token-rotation
      // race is answered TOKEN_INVALID too, and that is a healthy session.
      if (code === 'TOKEN_INVALID') {
        if (sessionWasRotatedUnderneath(requestToken)) {
          return retryWithCurrentToken(originalRequest)
        }
        clearTokens()
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('auth:logout'))
        }
        return Promise.reject(
          new ApiError(ErrorCode.TOKEN_INVALID, 401, 'Token invalid. Please log in again.'),
        )
      }

      originalRequest._retry = true

      try {
        const newToken = await refreshTokens()
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`
        }
        return apiClient(originalRequest)
      } catch {
        // R4-05: /auth/refresh itself answers TOKEN_INVALID when a concurrent
        // refresh already rotated the token. If that rotation landed while we
        // were waiting, the session is fine — retry on the new token instead of
        // treating the loser of the race as a dead session.
        if (sessionWasRotatedUnderneath(requestToken)) {
          try {
            return await retryWithCurrentToken(originalRequest)
          } catch {
            // the retry failed too — fall through to the sign-out below
          }
        }
        // Only force logout when the request carried authenticated intent (its
        // own token was rejected/expired). A clean-slate call that raced ahead
        // of the mount-time session restore must not drop the user to login.
        if (hadAuthHeader) {
          clearTokens()
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('auth:logout'))
          }
        }
        return Promise.reject(
          new ApiError(ErrorCode.UNAUTHENTICATED, 401, 'Session expired. Please log in again.'),
        )
      }
    }

    // L-001: Retry on429 with exponential backoff using RATE_LIMIT constants.
    // Only retry on bare429 (e.g. from CDN/nginx) with a real URL — not when
    // the API explicitly returns a RATE_LIMITED code or the request has no URL.
    if (status === 429 && !code && originalRequest.url && !originalRequest._retry) {
      const retryCount = originalRequest._retryCount ?? 0
      if (retryCount < RATE_LIMIT.MAX_RETRIES) {
        const delay = RATE_LIMIT.BASE_DELAY_MS * Math.pow(2, retryCount)
        await new Promise((resolve) => setTimeout(resolve, delay));
        originalRequest._retryCount = retryCount + 1
        return apiClient(originalRequest)
      }
    }

    return Promise.reject(mapHttpError(status, code, detail))
  },
)

export default apiClient
