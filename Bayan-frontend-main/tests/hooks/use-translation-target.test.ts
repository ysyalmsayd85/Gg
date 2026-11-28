import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, cleanup } from '@testing-library/react'
import {
  useTranslationTarget,
  getStoredTranslationTarget,
  setStoredTranslationTarget,
  isSupportedTarget,
} from '@/lib/hooks/use-translation-target'
import { STORAGE_KEYS } from '@/lib/api/constants'
import { SUPPORTED_LANGUAGES } from '@/lib/stores/language-store'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ language: 'ar', direction: 'rtl', isReady: true }),
}))

describe('use-translation-target (FP-3.3)', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    cleanup()
  })

  it('defaults to auto when nothing is stored', () => {
    const { result } = renderHook(() => useTranslationTarget())
    expect(result.current.translationTarget).toBe('auto')
  })

  it('resolves auto to the current app language', () => {
    const { result } = renderHook(() => useTranslationTarget())
    expect(result.current.effectiveTarget).toBe('ar')
  })

  it('persists an explicit target to localStorage and uses it effectively', () => {
    const { result } = renderHook(() => useTranslationTarget())
    act(() => result.current.setTranslationTarget('fr'))
    expect(result.current.translationTarget).toBe('fr')
    expect(result.current.effectiveTarget).toBe('fr')
    expect(localStorage.getItem(STORAGE_KEYS.TRANSLATION_TARGET)).toBe('fr')
  })

  it('restores a previously stored target on init', () => {
    setStoredTranslationTarget('es')
    const { result } = renderHook(() => useTranslationTarget())
    expect(result.current.translationTarget).toBe('es')
    expect(result.current.effectiveTarget).toBe('es')
  })

  it('isSupportedTarget accepts auto and known language codes only', () => {
    expect(isSupportedTarget('auto')).toBe(true)
    expect(isSupportedTarget('zh')).toBe(true)
    expect(isSupportedTarget('xx')).toBe(false)
    for (const l of SUPPORTED_LANGUAGES) {
      expect(isSupportedTarget(l.code)).toBe(true)
    }
  })

  it('ignores an invalid stored value and falls back to auto', () => {
    localStorage.setItem(STORAGE_KEYS.TRANSLATION_TARGET, 'bogus')
    expect(getStoredTranslationTarget()).toBe('auto')
  })
})
