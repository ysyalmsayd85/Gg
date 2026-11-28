'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { isFeatureEnabled } from '@/lib/feature-flags'
import { SubmissionsScreen } from '@/components/publish/submissions-screen'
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

export default function LibrarySubmissionsPage() {
  const router = useRouter()
  const pathname = usePathname()
  const { isAuthenticated, isInitialized } = useAuthStore()

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace(authRedirectUrl(pathname))
    }
  }, [isInitialized, isAuthenticated, router, pathname])

  if (!isInitialized || !isAuthenticated) {
    return <Spinner />
  }

  if (!isFeatureEnabled('SELF_PUBLISHING')) {
    return <FeatureDisabled />
  }

  return <SubmissionsScreen />
}
