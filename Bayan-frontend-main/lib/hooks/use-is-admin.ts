'use client'

import { useEffect, useState } from 'react'
import { rolesApi } from '@/lib/api/roles'
import { verifyAdminBackendAccess } from '@/lib/security/authz'
import { useAuthStore } from '@/lib/stores/auth-store'

let cachedIsAdmin: boolean | null = null

/**
 * Known role slugs that grant admin-level access.
 *
 * **Authorization posture (T4.3):** This heuristic is purely cosmetic.
 * All admin/tier enforcement MUST be performed server-side. The backend
 * must reject unauthorized requests to `/admin/*` endpoints independently.
 */
const ADMIN_ROLES = new Set(['admin', 'super_admin'])

/** Check whether a single permission string indicates admin access. */
function isAdminPermission(p: string): boolean {
  return (
    ADMIN_ROLES.has(p) ||
    p.startsWith('admin.') ||
    p.startsWith('CAN_') ||
    p.endsWith(':admin') ||
    p.endsWith(':manage')
  )
}

function checkIsAdmin(perms: string[]): boolean {
  return perms.some((p) => typeof p === 'string' && isAdminPermission(p))
}

/**
 * Client-side admin permission check.
 *
 * Resolves asynchronously by fetching `GET /roles/permissions` and applying
 * a heuristic to determine admin status. Result is cached for the session.
 *
 * **Authorization posture (T4.3):** This is cosmetic only. The backend MUST
 * enforce admin authorization on all `/admin/*` endpoints. Do not rely on
 * this hook for security — use it solely to control UI visibility.
 */
export function useIsAdmin(): boolean {
  const [isAdmin, setIsAdmin] = useState<boolean>(cachedIsAdmin === true)
  const isInitialized = useAuthStore((s) => s.isInitialized)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  useEffect(() => {
    // Wait for the session to finish booting (AuthInit → checkAuthState) before
    // probing the backend. Fetching /roles/permissions during the boot window
    // fires without an Authorization header yet (the token is restored/rotated
    // asynchronously) and the API answers 401 — a correct response that we must
    // NOT cache as "not admin", or a reload of /admin would lock a real admin
    // out of the console for the rest of the session.
    if (!isInitialized) return

    if (!isAuthenticated) {
      // Logged out or session ended — never cache this state; the user can
      // authenticate again in this SPA session and must be re-probed.
      cachedIsAdmin = null
      setIsAdmin(false)
      return
    }

    if (cachedIsAdmin !== null) {
      setIsAdmin(cachedIsAdmin)
      return
    }

    let cancelled = false
    rolesApi
      .getPermissions()
      .then((perms) => {
        if (cancelled) return
        const admin = checkIsAdmin(perms)
        cachedIsAdmin = admin
        setIsAdmin(admin)
      })
      .catch(() => {
        // Transient failure (401/network) must not permanently lock the admin
        // console — leave the cache unset so a later mount re-probes.
        if (cancelled) return
        setIsAdmin(false)
      })
    return () => {
      cancelled = true
    }
  }, [isInitialized, isAuthenticated])

  // T4.3: backend-confirmed admin access. When the cosmetic permission
  // heuristic says "admin", probe /admin/users; a 403 means the backend does
  // not actually authorize this account, so hide admin UI. Transient/network
  // errors are tolerated (we keep the cosmetic hint rather than strip UI).
  useEffect(() => {
    if (!isAdmin) return
    let cancelled = false
    verifyAdminBackendAccess().then((ok) => {
      if (cancelled) return
      if (!ok) {
        cachedIsAdmin = false
        setIsAdmin(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [isAdmin])

  return isAdmin
}

/** Exported for testing. */
export { checkIsAdmin, ADMIN_ROLES }
