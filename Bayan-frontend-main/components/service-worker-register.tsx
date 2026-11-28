'use client'

import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { useLanguage } from '@/lib/hooks/use-language'

export function ServiceWorkerRegister() {
  const { t } = useLanguage()
  const tRef = useRef(t)
  tRef.current = t

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      process.env.NODE_ENV !== 'production'
    ) {
      return
    }

    const onLoad = () => {
      const hadController = !!navigator.serviceWorker.controller

      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' })
          }
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing
            if (newWorker) {
              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  newWorker.postMessage({ type: 'SKIP_WAITING' })
                }
              })
            }
          })
        })
        // A failed registration is a diagnostic, not a user-facing error: the
        // app keeps working from the cache/network path it already has.
        // eslint-disable-next-line no-console
        .catch((err) => console.debug('[SW] registration failed:', err))

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController) return
        toast(tRef.current('common.update_available'), {
          action: {
            label: tRef.current('common.reload'),
            onClick: () => window.location.reload(),
          },
        })
      })
    }

    window.addEventListener('load', onLoad)
    return () => window.removeEventListener('load', onLoad)
  }, [])

  return null
}
