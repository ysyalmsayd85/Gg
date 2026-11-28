/**
 * T4.2: Validates a post-login redirect target from ?redirect= to block
 * open-redirect attacks. Only same-app relative paths are allowed.
 */
export function sanitizeRedirect(raw?: string | null): string {
  if (!raw) return '/'
  const value = raw.trim()
  if (!value) return '/'
  let decoded: string
  try {
    decoded = decodeURIComponent(value)
  } catch {
    decoded = value
  }
  if (decoded.startsWith('//')) return '/'
  if (decoded.startsWith('/\\')) return '/'
  if (decoded.startsWith('\\')) return '/'
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(decoded)) return '/'
  const path = decoded.startsWith('/') ? value : '/' + decoded
  return path
}

/**
 * Builds the /auth URL a client-side auth gate should send the visitor to,
 * carrying the path they were trying to reach so `use-auth` can return them
 * there after sign-in.
 *
 * middleware.ts already appends ?redirect= when the refresh cookie is absent,
 * but the client gates fire in the other case — cookie present, client store
 * resolved to logged-out — and a bare `router.replace('/auth')` dropped the
 * destination on the floor, dumping the user on the home page after login.
 * Passing the path through sanitizeRedirect keeps this a same-app relative
 * target, matching the open-redirect rule above.
 */
export function authRedirectUrl(pathname: string): string {
  return `/auth?redirect=${encodeURIComponent(sanitizeRedirect(pathname))}`
}
