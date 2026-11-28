'use client'

import { useEffect, useRef } from 'react'

const LIGHT_DEFAULT = '#4338CA'
const DARK_DEFAULT = '#0a0a0c'

export function useThemeColor(categoryColor?: string | null) {
  const metaRef = useRef<HTMLMetaElement | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    let meta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.appendChild(meta)
    }
    metaRef.current = meta
  }, [])

  useEffect(() => {
    const meta = metaRef.current
    if (!meta) return
    const isDark = document.documentElement.classList.contains('dark')
    meta.content = categoryColor || (isDark ? DARK_DEFAULT : LIGHT_DEFAULT)
  }, [categoryColor])

  useEffect(() => {
    const meta = metaRef.current
    if (!meta) return
    const observer = new MutationObserver(() => {
      if (!meta) return
      if (categoryColor) return
      const isDark = document.documentElement.classList.contains('dark')
      meta.content = isDark ? DARK_DEFAULT : LIGHT_DEFAULT
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => observer.disconnect()
  }, [categoryColor])
}
