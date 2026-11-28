'use client'

import { useEffect } from 'react'
import { useLanguage } from '@/lib/hooks/use-language'

export function LanguageInit() {
  const { language, direction, isReady } = useLanguage()

  useEffect(() => {
    // Only touch the document once translations are available for the active
    // language, so the dir/lang switch never races the seeded first paint.
    if (!isReady) return
    document.documentElement.lang = language
    document.documentElement.dir = direction
  }, [isReady, language, direction])

  return null
}