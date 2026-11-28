'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ReaderContainer } from "@/components/reader/reader-container"
import { FeatureDisabled } from "@/components/feature-disabled"
import { isFeatureEnabled } from '@/lib/feature-flags'
import { useAuthStore } from '@/lib/stores/auth-store'

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )
}

export default function Page({ bookId }: { bookId: string | null }) {
  const router = useRouter()
  const { isAuthenticated, isInitialized } = useAuthStore()

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace('/auth')
    }
  }, [isInitialized, isAuthenticated, router])

  if (!isInitialized || !isAuthenticated) {
    return <Spinner />
  }

  if (!isFeatureEnabled('READER')) {
    return <FeatureDisabled />
  }
  return <ReaderContainer bookId={bookId} />
}
