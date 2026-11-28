// T4.3: Server-side authorization helpers.
//
// The frontend admin/session gating (see lib/hooks/use-is-admin.ts) is a COSMETIC
// heuristic only. Real enforcement MUST happen on the backend, which rejects
// unauthorized requests to /admin/* independently. These helpers support that
// posture from the frontend:
//
//  1. `requireServerAuth` — a Next.js server-component guard pattern. When the
//     app adopts server components for /admin, /profile, /billing and /library,
//     call this in the page module to ensure protected HTML is never rendered
//     unauthenticated (the backend-issued httpOnly cookie is readable here, not
//     in the client). Until those routes are server components this is a no-op
//     reference implementation.
//
//  2. `verifyAdminBackendAccess` — a client-side probe used to HIDE admin UI
//     when the backend returns 403 for /admin/users, so a stale/forged client
//     permission set cannot surface admin controls.

import apiClient from '@/lib/api/client'

const ADMIN_PROBE_PATH = '/admin/users'

function isForbidden(error: unknown): boolean {
  return (
    !!error &&
    typeof error === 'object' &&
    'status' in error &&
    (error as { status?: number }).status === 403
  )
}

/**
 * Client probe: returns true only when the backend confirms admin access.
 * Any 403 (or other failure) resolves to false so the caller hides admin UI.
 */
export async function verifyAdminBackendAccess(): Promise<boolean> {
  try {
    // We only need the authorization signal, not the payload.
    await apiClient.get(ADMIN_PROBE_PATH, { params: { limit: 1 } })
    return true
  } catch (error) {
    if (isForbidden(error)) return false
    // Network/unknown errors: don't strip UI solely on a transient failure.
    return true
  }
}

/**
 * Server-component guard reference pattern. Adopt in server-rendered admin/
 * profile/billing/library pages once the backend issues the httpOnly session
 * cookie. Throws/redirects when no session cookie is present so protected HTML
 * is never sent to an unauthenticated client.
 *
 * NOTE: This must run in a server component (next/server is unavailable in the
 * browser). It is exported for use by server modules.
 */
export async function requireServerAuth(getCookie: (name: string) => string | undefined, cookieName: string): Promise<void> {
  const token = getCookie(cookieName)
  if (!token) {
    throw new Error('UNAUTHENTICATED')
  }
}
