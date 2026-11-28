'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { isFeatureEnabled } from '@/lib/feature-flags'
import { PublishContainer } from '@/components/publish/publish-container'
import { FeatureDisabled } from '@/components/feature-disabled'
import { useAuthStore } from '@/lib/stores/auth-store'
import { authRedirectUrl } from '@/lib/utils/redirect'

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )
}

export default function PublishPage() {
  const router = useRouter()
  const pathname = usePathname()
  const { isAuthenticated, isInitialized } = useAuthStore()

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      // Carry the intended path so a contributor who lands here logged-out
      // returns to the submit form after signing in.
      router.replace(authRedirectUrl(pathname))
    }
  }, [isInitialized, isAuthenticated, router, pathname])

  if (!isInitialized || !isAuthenticated) {
    return <Spinner />
  }

  if (!isFeatureEnabled('SELF_PUBLISHING')) {
    return <FeatureDisabled />
  }
  return <PublishContainer />
}
