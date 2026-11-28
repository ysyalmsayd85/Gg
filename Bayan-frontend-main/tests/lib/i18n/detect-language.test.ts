import { describe, it, expect } from 'vitest'
import {
  detectLanguageFromAcceptLanguage,
  isSupportedLanguage,
} from '@/lib/i18n/detect-language'

describe('detectLanguageFromAcceptLanguage', () => {
  it('picks the first supported language tag', () => {
    expect(detectLanguageFromAcceptLanguage('fr-CA, fr;q=0.9, en;q=0.8')).toBe('fr')
    expect(detectLanguageFromAcceptLanguage('zh-CN, zh;q=0.9, ar;q=0.8')).toBe('zh')
    expect(detectLanguageFromAcceptLanguage('ru, en-us;q=0.5')).toBe('ru')
  })

  it('normalizes case and regional suffixes', () => {
    expect(detectLanguageFromAcceptLanguage('EN-US, en;q=0.9')).toBe('en')
    expect(detectLanguageFromAcceptLanguage('Es-419, es;q=0.9')).toBe('es')
  })

  it('skips unsupported tags', () => {
    expect(detectLanguageFromAcceptLanguage('de-DE, de;q=0.9')).toBe(null)
    expect(detectLanguageFromAcceptLanguage('')).toBe(null)
    expect(detectLanguageFromAcceptLanguage(null)).toBe(null)
    expect(detectLanguageFromAcceptLanguage(undefined)).toBe(null)
  })

  it('falls back to the first supported tag after unsupported ones', () => {
    expect(detectLanguageFromAcceptLanguage('de-DE, ja;q=0.9, ar;q=0.8')).toBe('ar')
  })

  it('maps Arabic and Urdu correctly', () => {
    expect(detectLanguageFromAcceptLanguage('ar-EG, ar;q=0.9')).toBe('ar')
    expect(detectLanguageFromAcceptLanguage('ur-PK, ur;q=0.9')).toBe('ur')
  })
})

describe('isSupportedLanguage', () => {
  it('accepts only known codes', () => {
    expect(isSupportedLanguage('ar')).toBe(true)
    expect(isSupportedLanguage('pt')).toBe(true)
    expect(isSupportedLanguage('xx')).toBe(false)
    expect(isSupportedLanguage(undefined)).toBe(false)
  })
})