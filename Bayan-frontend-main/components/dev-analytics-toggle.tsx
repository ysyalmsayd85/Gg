'use client'

import { useDevAnalytics } from '@/lib/hooks/use-dev-analytics'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

export function DevAnalyticsToggle() {
  const { optedIn, eventCount, pageViews, isDev, toggle, trackPageView } = useDevAnalytics()
  const pathname = usePathname()
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    if (optedIn && pathname) {
      trackPageView(pathname)
    }
  }, [optedIn, pathname, trackPageView])

  if (!isDev) return null

  return (
    <div
      className="fixed bottom-20 start-4 z-[999]"
      dir="ltr"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-mono shadow-lg transition-all ${
          optedIn
            ? 'bg-green-600 text-white'
            : 'bg-muted/80 text-muted-foreground hover:bg-muted'
        }`}
        title={optedIn ? 'Analytics Debug: ON' : 'Analytics Debug: OFF'}
      >
        <span className="size-1.5 rounded-full bg-current opacity-60" />
        {optedIn ? `📊 ${eventCount}` : '📊'}
      </button>

      {expanded && (
        <div className="absolute bottom-full start-0 mb-2 w-56 rounded-xl border border-border bg-card p-3 shadow-xl">
          <div className="mb-2 text-xs font-semibold text-card-foreground">
            Analytics Debug
          </div>

          <div className="mb-3 space-y-1 text-xs text-muted-foreground">
            <div className="flex justify-between">
              <span>Status</span>
              <span className={optedIn ? 'font-medium text-green-600' : ''}>
                {optedIn ? 'Enabled' : 'Disabled'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Events</span>
              <span>{eventCount}</span>
            </div>
            <div className="flex justify-between">
              <span>Page Views</span>
              <span>{pageViews}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={toggle}
            className={`w-full rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              optedIn
                ? 'bg-destructive/10 text-destructive hover:bg-destructive/20'
                : 'bg-primary/10 text-primary hover:bg-primary/20'
            }`}
          >
            {optedIn ? 'Disable' : 'Enable'}
          </button>

          <div className="mt-2 text-[10px] leading-relaxed text-muted-foreground/60">
            When enabled, analytics events are logged to the browser console.
            This toggle is only visible in development mode.
          </div>
        </div>
      )}
    </div>
  )
}
