'use client'

import { useLanguageStore } from '@/lib/stores/language-store'

export function useRTL() {
  const direction = useLanguageStore((s) => s.direction)
  const isRTL = direction === 'rtl'
  return { isRTL, direction }
}
