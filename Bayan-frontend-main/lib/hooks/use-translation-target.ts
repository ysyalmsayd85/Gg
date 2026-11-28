'use client'

import { useCallback, useEffect, useState } from 'react'
import { useLanguage } from './use-language'
import { STORAGE_KEYS } from '@/lib/api/constants'
import { SUPPORTED_LANGUAGES, type LanguageCode } from '@/lib/stores/language-store'

// FP-3.3: translation-target preference. "auto" (the default) means a
// translation targets the current app language; an explicit LanguageCode
// overrides it. Persisted in localStorage so the choice survives reloads.
export type TranslationTarget = LanguageCode | 'auto'

export function isSupportedTarget(value: string): value is TranslationTarget {
  return value === 'auto' || SUPPORTED_LANGUAGES.some((l) => l.code === value)
}

export function getStoredTranslationTarget(): TranslationTarget {
  if (typeof window === 'undefined') return 'auto'
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.TRANSLATION_TARGET)
    return stored && isSupportedTarget(stored) ? stored : 'auto'
  } catch {
    return 'auto'
  }
}

export function setStoredTranslationTarget(target: TranslationTarget): void {
  try {
    localStorage.setItem(STORAGE_KEYS.TRANSLATION_TARGET, target)
  } catch {
    // storage unavailable — preference is best-effort
  }
}

export function useTranslationTarget() {
  const { language } = useLanguage()
  const [target, setTarget] = useState<TranslationTarget>(getStoredTranslationTarget)

  useEffect(() => {
    setStoredTranslationTarget(target)
  }, [target])

  // Resolve "auto" to the current app language so callers never send "auto".
  const effectiveTarget: LanguageCode = target === 'auto' ? language : target

  const setTranslationTarget = useCallback((t: TranslationTarget) => setTarget(t), [])

  return {
    translationTarget: target,
    effectiveTarget,
    setTranslationTarget,
  }
}
