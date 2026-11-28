export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000/api/v1'

// Stage 5.4: VAPID public key the browser uses to create a Web Push
// subscription. Pair it with the backend's VAPID_PRIVATE_KEY. Empty by
// default so the app works without push configuration.
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ''

/**
 * Returns a human-readable problem when the API base URL is not safe for a
 * production deployment (empty or pointing at localhost), or null when OK.
 */
export function validateApiBaseUrl(url: string): string | null {
  const u = (url || '').trim()
  if (!u) return 'NEXT_PUBLIC_API_BASE_URL is empty'
  if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?/i.test(u)) {
    return `NEXT_PUBLIC_API_BASE_URL points at localhost (${u})`
  }
  return null
}

if (process.env.NEXT_PUBLIC_ENV === 'production') {
  const problem = validateApiBaseUrl(API_BASE_URL)
  if (problem) {
    throw new Error(
      `[bayan] ${problem}. Set NEXT_PUBLIC_API_BASE_URL to the deployed backend URL before building for production.`,
    )
  }
}

export const STORAGE_KEYS = {
  USER: 'bayan_user',
  LANGUAGE: 'bayan_language',
  REFRESH_TOKEN: 'bayan_refresh_token',
  // T4.2: Google OAuth round-trip state (nonce verification + post-login target)
  OAUTH_NONCE: 'bayan_oauth_nonce',
  OAUTH_REDIRECT: 'bayan_oauth_redirect',
  VOCABULARY: 'bayan_vocabulary',
  // FP-3.3: translation-target preference. "auto" (default) means translations
  // target the current app language; a concrete code overrides it.
  TRANSLATION_TARGET: 'bayan_translation_target',
} as const

export const RATE_LIMIT = {
  MAX_RETRIES: 3,
  BASE_DELAY_MS: 1000,
  LOGIN_MAX: 5,
  REGISTER_MAX: 5,
  GENERAL_MAX: 60,
  WINDOW_MINUTES: 15,
} as const

// R7: there is NO client-side session marker cookie anymore. The frontend
// derives auth state from the in-memory bearer token (client.ts) and the
// backend only sets one httpOnly auth cookie — bayan_refresh — which JS can
// neither read nor write, so a CSRF surface via a JS cookie cannot exist.
// Server-side gating (middleware.ts, lib/auth/server.ts) reads the long-lived
// bayan_refresh cookie as a "a session MAY exist" signal; the backend still
// validates every API call. T4.2: the dead client-side CSRF plumbing
// (JS-readable CSRF cookie that nothing ever set) was deleted. CSRF protection
// becomes relevant again only if/when cookie-based bearer auth lands — and it
// must then be implemented with a server-set token, not a JS-readable cookie.

export const REFRESH_COOKIE = 'bayan_refresh'

// ---- Refresh-token transport mode (T4.1 [BE]) ----
// V-001 (5.6): the httpOnly refresh-cookie contract is now the DEFAULT. The
// backend issues the refresh token as an httpOnly, SameSite=Strict cookie
// scoped to Path=/, so no refresh-token material ever reaches sessionStorage
// (or even JS memory) and an XSS-injected script cannot steal it. The browser
// attaches the cookie automatically to POST /auth/refresh and /auth/logout.

// The legacy interim transport (refresh token posted in the request body and
// mirrored to sessionStorage per tab) remains available ONLY as an explicit
// opt-out for deployments that cannot rely on same-site cookies — set
// NEXT_PUBLIC_AUTH_REFRESH_COOKIE=false to restore it.
export function isRefreshCookieEnabled(): boolean {
  return process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE !== 'false'
}

// ---- Token persistence (H-005: sessionStorage over localStorage — LEGACY) ----
// Interim transport only (T4.1), reachable now ONLY when the operator opts
// out of the cookie contract with NEXT_PUBLIC_AUTH_REFRESH_COOKIE=false.
// Refresh tokens are stored in sessionStorage (not localStorage) to limit XSS
// exposure to the current tab session; the token is dropped when the tab
// closes. It does NOT survive a browser restart and does NOT protect against
// XSS in the live tab — the httpOnly cookie contract above is the default.
//
// The ACCESS token is NEVER written to any storage — it lives in-memory in
// client.ts and is discarded on page navigation (restored via refresh).

export const TOKEN_STORE = {
  getRefresh(): string | null {
    try { return sessionStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN) } catch { return null }
  },
  setRefresh(token: string): void {
    try { sessionStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, token) } catch {}
  },
  removeRefresh(): void {
    try { sessionStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN) } catch {}
  },
  getUser<T = unknown>(): T | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEYS.USER)
      return raw ? (JSON.parse(raw) as T) : null
    } catch { return null }
  },
  setUser(user: unknown): void {
    try { sessionStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user)) } catch {}
  },
  removeUser(): void {
    try { sessionStorage.removeItem(STORAGE_KEYS.USER) } catch {}
  },
}
