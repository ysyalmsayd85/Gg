'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import type { ImageProps } from 'next/image'

function getEffectiveConnection(): 'slow' | 'fast' | 'offline' {
  if (typeof navigator === 'undefined' || !('connection' in navigator)) return 'fast'
  const conn = (navigator as Navigator & { connection?: { effectiveType?: string; saveData?: boolean } }).connection
  if (!conn) return 'fast'
  if (conn.saveData) return 'slow'
  if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g') return 'slow'
  if (conn.effectiveType === '3g') return 'slow'
  return 'fast'
}

type AdaptiveImageProps = Omit<ImageProps, 'loading'> & {
  lowQuality?: number
}

export function AdaptiveImage({ lowQuality = 30, sizes, ...props }: AdaptiveImageProps) {
  // Resolve the connection speed only after hydration so the server and the
  // client always render identical markup (a slow client would otherwise
  // mismatch the server's "fast" branch and break hydration).
  const [connectionSpeed, setConnectionSpeed] = useState<'slow' | 'fast' | 'offline'>('fast')
  const [loaded, setLoaded] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    setConnectionSpeed(getEffectiveConnection())
  }, [])

  useEffect(() => {
    const el = imgRef.current
    if (!el) return
    if (el.complete) {
      setLoaded(true)
      return
    }
    const onLoad = () => setLoaded(true)
    el.addEventListener('load', onLoad)
    return () => el.removeEventListener('load', onLoad)
  }, [connectionSpeed])

  if (connectionSpeed === 'slow') {
    return (
      <Image
        ref={imgRef}
        loading="lazy"
        quality={lowQuality}
        sizes={sizes || '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw'}
        {...props}
        className={`${props.className ?? ''} ${loaded ? '' : 'opacity-80 saturate-50'}`}
      />
    )
  }

  return (
    <Image
      loading="lazy"
      sizes={sizes || '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw'}
      {...props}
    />
  )
}