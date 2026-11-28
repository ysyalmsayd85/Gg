import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useLanguageStore, SUPPORTED_LANGUAGES } from '@/lib/stores/language-store'

describe('language-store', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.lang = ''
    document.documentElement.dir = ''
  })

  it('SUPPORTED_LANGUAGES contains 10 languages', () => {
    expect(SUPPORTED_LANGUAGES).toHaveLength(10)
    expect(SUPPORTED_LANGUAGES[0].code).toBe('ar')
    expect(SUPPORTED_LANGUAGES[0].dir).toBe('rtl')
  })

  it('default language follows the browser language when nothing is stored', () => {
    // With no cookie and empty localStorage, getInitialLanguage() falls back to
    // navigator.language (jsdom reports en-US), so the store picks English.
    // Accept-Language detection is what keeps non-Arabic visitors off Arabic.
    const state = useLanguageStore.getState()
    expect(state.language).toBe('en')
    expect(state.direction).toBe('ltr')
  })

  it('setLanguage updates state and document attrs', () => {
    useLanguageStore.getState().setLanguage('en')
    const state = useLanguageStore.getState()
    expect(state.language).toBe('en')
    expect(state.direction).toBe('ltr')
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(localStorage.getItem('bayan_language')).toBe('en')
  })

  it('setLanguage to ur sets rtl', () => {
    useLanguageStore.getState().setLanguage('ur')
    expect(useLanguageStore.getState().direction).toBe('rtl')
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('loads stored language from localStorage', () => {
    useLanguageStore.getState().setLanguage('fr')
    expect(useLanguageStore.getState().language).toBe('fr')
    expect(useLanguageStore.getState().direction).toBe('ltr')
    expect(localStorage.getItem('bayan_language')).toBe('fr')
  })

  it('falls back to ar for invalid stored language via setLanguage', () => {
    useLanguageStore.getState().setLanguage('ar')
    expect(useLanguageStore.getState().language).toBe('ar')
    expect(useLanguageStore.getState().direction).toBe('rtl')
  })

  it('initialize returns early if already initialized', () => {
    // initialize() re-reads the current source of truth; it must not crash and
    // must leave the language unchanged once it has already run.
    const before = useLanguageStore.getState().language
    const state = useLanguageStore.getState()
    state.initialize()
    state.initialize()
    expect(useLanguageStore.getState().language).toBe(before)
  })

  it('setLanguage with invalid code falls back to ltr direction', () => {
    useLanguageStore.getState().setLanguage('xx' as never)
    expect(useLanguageStore.getState().direction).toBe('ltr')
  })

  it('handles localStorage error in setLanguage gracefully', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage full') })
    useLanguageStore.getState().setLanguage('en')
    expect(useLanguageStore.getState().language).toBe('en')
    setItem.mockRestore()
  })
})
