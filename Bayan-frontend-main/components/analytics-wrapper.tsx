'use client'

import { Analytics } from '@vercel/analytics/next'
import { useDevAnalytics } from '@/lib/hooks/use-dev-analytics'

export function AnalyticsWrapper() {
  const { optedIn, isDev } = useDevAnalytics()

  if (typeof window === 'undefined') return null

  if (isDev) {
    if (!optedIn) return null
    return <Analytics />
  }

  return <Analytics />
}
