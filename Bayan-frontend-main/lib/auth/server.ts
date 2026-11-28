import { cookies } from 'next/headers'
import { REFRESH_COOKIE } from '@/lib/api/constants'

/**
 * Server-component authorization check (T4.3 hardening).
 *
 * Reads the long-lived httpOnly `bayan_refresh` cookie on the server so
 * protected routes can refuse to render privileged HTML before it ever reaches
 * the client. This is defense-in-depth on top of `middleware.ts` and the client
 * auth store — the backend MUST still validate the real JWT and enforce admin
 * authorization on every /admin/* API call.
 *
 * Note: the cookie only proves a session *may* exist; it is not a token. The
 * actual token validity is established by the backend per request. The access
 * token itself lives in the client's memory, so it can never be read here (R7).
 */
export async function isServerAuthenticated(): Promise<boolean> {
  const store = await cookies()
  return store.has(REFRESH_COOKIE)
}
