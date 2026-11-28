'use client'

import { useCallback, useEffect, useRef } from 'react'

type InfiniteScrollOptions = {
  enabled?: boolean
  rootMargin?: string
}

export function useInfiniteScroll<T extends HTMLElement = HTMLDivElement>(
  onIntersect: () => void,
  options: InfiniteScrollOptions = {},
) {
  const { enabled = true, rootMargin = '400px' } = options
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled
  const rootMarginRef = useRef(rootMargin)
  rootMarginRef.current = rootMargin
  const callbackRef = useRef(onIntersect)
  callbackRef.current = onIntersect
  const observerRef = useRef<IntersectionObserver | null>(null)

  const disconnect = () => {
    observerRef.current?.disconnect()
    observerRef.current = null
  }

  const sentinelRef = useCallback(
    (element: T | null) => {
      disconnect()
      if (!element || !enabledRef.current || typeof IntersectionObserver === 'undefined') return
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            callbackRef.current()
          }
        },
        { rootMargin: rootMarginRef.current },
      )
      observer.observe(element)
      observerRef.current = observer
    },
    [],
  )

  useEffect(() => disconnect, [])

  return sentinelRef
}
