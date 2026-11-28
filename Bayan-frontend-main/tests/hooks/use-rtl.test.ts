import { describe, it, expect } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useRTL } from '@/lib/hooks/use-rtl'
import { useLanguageStore } from '@/lib/stores/language-store'

describe('useRTL', () => {
  it('returns isRTL=true for Arabic', () => {
    useLanguageStore.setState({ language: 'ar', direction: 'rtl' })
    const { result } = renderHook(() => useRTL())
    expect(result.current.isRTL).toBe(true)
    expect(result.current.direction).toBe('rtl')
  })

  it('returns isRTL=false for English', () => {
    useLanguageStore.setState({ language: 'en', direction: 'ltr' })
    const { result } = renderHook(() => useRTL())
    expect(result.current.isRTL).toBe(false)
    expect(result.current.direction).toBe('ltr')
  })
})
