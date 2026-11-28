'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

const STORAGE_KEY = 'bayan_dev_analytics'
const isDev = process.env.NODE_ENV === 'development'

export function useDevAnalytics() {
  const [optedIn, setOptedIn] = useState(false)
  const [eventCount, setEventCount] = useState(0)
  const [pageViews, setPageViews] = useState(0)
  const initialized = useRef(false)

  useEffect(() => {
    if (!isDev || initialized.current) return
    initialized.current = true
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      setOptedIn(stored === 'true')
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    if (!isDev || !optedIn) return
    setPageViews((c) => c + 1)
  }, [optedIn])

  const toggle = useCallback(() => {
    setOptedIn((prev) => {
      const next = !prev
      try {
        localStorage.setItem(STORAGE_KEY, String(next))
      } catch { /* ignore */ }
      if (next) {
        setEventCount(0)
      }
      return next
    })
  }, [])

  const track = useCallback(
    (event: string, data?: Record<string, unknown>) => {
      if (!isDev || !optedIn) return
      const payload = { event, data, timestamp: new Date().toISOString() }
      console.log('[Analytics Debug]', payload)
      setEventCount((c) => c + 1)
    },
    [optedIn],
  )

  const trackPageView = useCallback(
    (path: string) => {
      if (!isDev || !optedIn) return
      const payload = { type: 'page_view', path, timestamp: new Date().toISOString() }
      console.log('[Analytics Debug]', payload)
      setEventCount((c) => c + 1)
      setPageViews((c) => c + 1)
    },
    [optedIn],
  )

  return {
    optedIn,
    eventCount,
    pageViews,
    isDev,
    toggle,
    track,
    trackPageView,
  }
}
