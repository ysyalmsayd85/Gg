import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useLanguage } from '@/lib/hooks/use-language'
import { useLanguageStore } from '@/lib/stores/language-store'

vi.mock('@/lib/i18n', () => ({
  getTranslations: vi.fn().mockResolvedValue({ common: {}, auth: {}, nav: {}, book: {}, library: {}, discover: {}, profile: {}, reader: {}, request: {}, notifications: {}, settings: {}, errors: {} }),
  getCachedTranslations: vi.fn().mockReturnValue(undefined),
  seedTranslations: vi.fn(),
  ensureFallbackEn: vi.fn(),
  translate: vi.fn((_t: any, key: string) => key),
}))

describe('useLanguage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useLanguageStore.setState({ language: 'ar', direction: 'rtl' })
  })

  it('returns current language and direction', () => {
    const { result } = renderHook(() => useLanguage())
    expect(result.current.language).toBe('ar')
    expect(result.current.direction).toBe('rtl')
  })

  it('returns key itself when no translations cached', () => {
    const { result } = renderHook(() => useLanguage())
    expect(result.current.t('hello')).toBe('hello')
    expect(result.current.t('world')).toBe('world')
  })

  it('changeLanguage updates to English and direction to ltr', async () => {
    const { getTranslations } = await import('@/lib/i18n')
    vi.mocked(getTranslations).mockResolvedValue({ common: { hello: 'Hello' }, auth: {}, nav: {}, book: {}, library: {}, discover: {}, profile: {}, reader: {}, request: {}, notifications: {}, settings: {}, errors: {} })

    const { result } = renderHook(() => useLanguage())
    await act(async () => {
      await result.current.changeLanguage('en')
    })

    expect(result.current.language).toBe('en')
    expect(result.current.direction).toBe('ltr')
  })

  it('changeLanguage to ur sets rtl direction', async () => {
    const { getTranslations } = await import('@/lib/i18n')
    vi.mocked(getTranslations).mockResolvedValue({ common: { hello: 'ہیلو' }, auth: {}, nav: {}, book: {}, library: {}, discover: {}, profile: {}, reader: {}, request: {}, notifications: {}, settings: {}, errors: {} })

    const { result } = renderHook(() => useLanguage())
    await act(async () => {
      await result.current.changeLanguage('ur')
    })

    expect(result.current.language).toBe('ur')
    expect(result.current.direction).toBe('rtl')
  })
})
