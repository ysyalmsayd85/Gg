import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { REFRESH_COOKIE } from '@/lib/api/constants'
import { detectLanguageFromAcceptLanguage } from '@/lib/i18n/detect-language'

// '/vocabulary' was absent here (D9): the route had no client gate either, so
// it was reachable anonymously. It is listed in the nav behind the VOCABULARY
// flag and is reached from the reader's "Start Review" flow, both authenticated.
const protectedRoutes = ['/', '/explore', '/billing', '/library', '/profile', '/requests', '/reviews', '/vocabulary', '/admin']

const publicRoutes = ['/auth', '/bayan', '/discover', '/design-system', '/publish']

const LANGUAGE_COOKIE = 'bayan_language'
const LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

function isProtectedRoute(pathname: string): boolean {
  if (publicRoutes.some((r) => pathname.startsWith(r))) return false
  if (pathname.startsWith('/book/') || pathname.startsWith('/reader/')) return false
  return protectedRoutes.some((r) => pathname === r || pathname.startsWith(r + '/'))
}

// ── CSP (H-3): nonce-based policy injected per-request ───────────────────────
// 'unsafe-inline' is removed from script-src; inline scripts carry the nonce.
// Host allowlists (Telegram, Google) are kept WITHOUT 'strict-dynamic' so that
// third-party widgets that dynamically create <script> elements (Telegram
// login, Google Identity Services) continue to load via host matching.
// Static shell pages (public/offline.html) load their runtime from an external
// same-origin file via script-src 'self' rather than an inline script — CSP
// source hashes are unreliable for inline shell scripts (Chromium rejects
// digests whose base64 contains '+' or '/'), so none are whitelisted here.
// tests/contracts/offline-static-shell.test.ts guards the no-inline-script rule.

// F1 (Phase 1): Next dev (Turbopack + React dev) requires `unsafe-eval` in
// script-src and opens an HMR websocket against the dev server origin. These
// are dev-only relaxations — the production header stays strict. The unit ts
// guard in tests/middleware/csp.test.ts asserts unsafe-eval / ws hosts are
// never present outside `NEXT_PUBLIC_ENV === 'development'`.
const NEXT_DEV_WS_HOSTS = 'ws://localhost:3000 ws://127.0.0.1:3000'

// Exported for tests (Stage 5.9 guards the CSP header contract):
// the deprecated, redundant `block-all-mixed-content` directive must never
// come back alongside `upgrade-insecure-requests`.
export function buildCspHeader(nonce: string): string {
  const isDev = process.env.NEXT_PUBLIC_ENV === 'development'
  const apiOrigin = (() => {
    try {
      const raw = process.env.NEXT_PUBLIC_API_BASE_URL
      if (!raw) return ''
      const url = new URL(raw)
      const isLocalApiHost =
        url.hostname === 'localhost' ||
        url.hostname === '127.0.0.1' ||
        url.hostname === '::1'
      if (isLocalApiHost && !isDev) return ''
      return `${url.protocol}//${url.hostname}${url.port ? `:${url.port}` : ''}`
    } catch {
      return ''
    }
  })()

  const wsOrigin = apiOrigin
    ? apiOrigin.replace('https:', 'wss:').replace('http:', 'ws:')
    : ''

  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-eval'" : ''} https://accounts.google.com https://apis.google.com https://telegram.org`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://covers.openlibrary.org https://*.us.archive.org https://archive.org https://annas-archive.org https://*.r2.cloudflarestorage.com",
    `connect-src 'self' https://api.telegram.org${apiOrigin ? ` ${apiOrigin}` : ''}${wsOrigin ? ` ${wsOrigin}` : ''}${isDev ? ` ${NEXT_DEV_WS_HOSTS}` : ''}`,
    "frame-src 'self' https://accounts.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ]
  return directives.join('; ')
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // C-012: Pick a default locale from the browser's Accept-Language header when
  // the visitor has not already chosen one, so non-Arabic visitors don't get
  // the Arabic UI by default. The layout reads the same cookie (or falls back
  // to the identical header detection), keeping SSR and hydration consistent.
  let response: NextResponse
  if (!isProtectedRoute(pathname) || request.cookies.get(REFRESH_COOKIE)?.value) {
    response = NextResponse.next()
  } else {
    const authUrl = new URL('/auth', request.url)
    // Only set redirect for safe, same-origin relative paths
    if (pathname.startsWith('/') && !pathname.startsWith('//') && !pathname.startsWith('http')) {
      authUrl.searchParams.set('redirect', pathname)
    }
    response = NextResponse.redirect(authUrl)
  }

  // ── H-3: nonce-based CSP ─────────────────────────────────────────────────
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const csp = buildCspHeader(nonce)

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)

  // Rebuild the response so the new request headers (with x-nonce) propagate
  // to Server Components (layout reads it via next/headers).
  response = NextResponse.next({
    request: { headers: requestHeaders },
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  })
  response.headers.set('Content-Security-Policy', csp)

  // ── Language cookie ──────────────────────────────────────────────────────
  // C-009 / R7: Only check cookie existence — and gate on the long-lived
  // httpOnly bayan_refresh cookie (Path=/, 30 days), NOT the access token.
  // The access token expires after 15 min; if middleware gated on it (or on a
  // JS-writable marker of the same cookie name) it would bounce the user to
  // /auth right as the token expires, before the client interceptor can
  // silently refresh. bayan_refresh persists for the whole session and is
  // cleared by the backend on logout, so middleware and the client agree in
  // both the fresh-login and expired-token cases. The backend still validates
  // the real JWT on every API call.
  if (!request.cookies.get(LANGUAGE_COOKIE)?.value) {
    const detected = detectLanguageFromAcceptLanguage(
      request.headers.get('accept-language'),
    )
    if (detected) {
      response.cookies.set(LANGUAGE_COOKIE, detected, {
        path: '/',
        maxAge: LANGUAGE_COOKIE_MAX_AGE,
        sameSite: 'lax',
        secure: true,
      })
    }
  }

  return response
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.svg$).*)'],
}
