'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { VocabularyPage } from '@/components/vocabulary/vocabulary-page'
import { useAuthStore } from '@/lib/stores/auth-store'
import { authRedirectUrl } from '@/lib/utils/redirect'

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )
}

export default function VocabularyClientPage() {
  const router = useRouter()
  const pathname = usePathname()
  const { isAuthenticated, isInitialized } = useAuthStore()

  // D9: /vocabulary was in neither middleware's protectedRoutes nor gated on the
  // client, so an anonymous visitor reached the page and every vocabulary call
  // answered 401. Gate on the resolved auth state, same as /library + /reviews.
  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace(authRedirectUrl(pathname))
    }
  }, [isInitialized, isAuthenticated, router, pathname])

  if (!isInitialized || !isAuthenticated) {
    return <Spinner />
  }

  return <VocabularyPage />
}
