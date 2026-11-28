'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { RequestsContainer } from '@/components/requests/requests-container'
import { useAuthStore } from '@/lib/stores/auth-store'
import { authRedirectUrl } from '@/lib/utils/redirect'

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )
}

export default function RequestsPage() {
  const router = useRouter()
  const pathname = usePathname()
  const { isAuthenticated, isInitialized } = useAuthStore()

  // D9: /requests relied on the middleware cookie check alone, so a session the
  // client store considers dead still mounted the surface and fired a GET that
  // answered 401. Gate on the resolved auth state, same as /library + /reviews.
  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace(authRedirectUrl(pathname))
    }
  }, [isInitialized, isAuthenticated, router, pathname])

  if (!isInitialized || !isAuthenticated) {
    return <Spinner />
  }

  return <RequestsContainer />
}
