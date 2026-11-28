'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/lib/stores/auth-store'
import { clearTokens } from '@/lib/api/client'

/**
 * 2.2.1: Single top-level client provider mounted once in app/layout.tsx.
 * Calls checkAuthState() exactly once on app load and is a NO-OP if
 * isInitialized is already true.
 *
 * 2.4.1: Listens for the auth:logout CustomEvent dispatched by the interceptor
 * when a refresh fails — clears state and routes to /auth.
 */
export function AuthInit() {
  const router = useRouter()
  const checkAuthState = useAuthStore((s) => s.checkAuthState)
  const initializedRef = useRef(false)

  // 2.2.1: Initialize auth exactly once on app load
  useEffect(() => {
    if (initializedRef.current) return
    initializedRef.current = true
    checkAuthState()
  }, [checkAuthState])

  // 2.4.1: Handle the auth:logout event from the interceptor
  useEffect(() => {
    const handleLogout = () => {
      clearTokens()
      useAuthStore.setState({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
      })
      router.push('/auth')
    }

    window.addEventListener('auth:logout', handleLogout)
    return () => window.removeEventListener('auth:logout', handleLogout)
  }, [router])

  return null
}
