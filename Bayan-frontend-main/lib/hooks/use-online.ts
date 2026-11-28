'use client'

import { useEffect, useState } from 'react'

/**
 * Returns the current network connectivity, reactively updating when the
 * browser goes online/offline. Defaults to `true` during SSR/first paint and
 * when the API is unreachable so the UI never assumes connectivity it can't
 * prove.
 */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true)

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  return online
}
