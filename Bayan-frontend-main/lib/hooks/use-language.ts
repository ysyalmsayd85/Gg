'use client'

import { useCallback, useEffect, useState } from 'react'
import { useLanguageStore, type LanguageCode } from '@/lib/stores/language-store'
import { getTranslations, getCachedTranslations, seedTranslations, ensureFallbackEn, translate, type Translations } from '@/lib/i18n'

const translationCache = new Map<string, Translations>()

function readSynced(language: string): Translations | undefined {
  const local = translationCache.get(language)
  if (local) return local
  // SSR-seeded via window.__BAYAN_I18N__ (layout.tsx). The module-load call to
  // seedTranslations() can run before the inline seed script executes during
  // streaming hydration, so re-seed lazily on every read until it hits.
  try {
    seedTranslations()
  } catch {}
  const seeded = getCachedTranslations(language)
  if (seeded) translationCache.set(language, seeded)
  return seeded
}

export function useLanguage() {
  const language = useLanguageStore((s) => s.language)
  const direction = useLanguageStore((s) => s.direction)
  const [, setVersion] = useState(0)

  useEffect(() => {
    ensureFallbackEn()
  }, [])

  useEffect(() => {
    if (!translationCache.has(language)) {
      getTranslations(language).then((translations) => {
        translationCache.set(language, translations)
        setVersion((v) => v + 1)
      })
    }
  }, [language])

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      const translations = readSynced(language)
      if (!translations) return key
      return translate(translations, key, params)
    },
    [language],
  )

  const changeLanguage = useCallback(
    async (code: LanguageCode) => {
      if (!translationCache.has(code)) {
        const translations = await getTranslations(code)
        translationCache.set(code, translations)
      }
      useLanguageStore.getState().setLanguage(code)
    },
    [],
  )

  const isReady = translationCache.has(language) || (() => { seedTranslations(); return !!getCachedTranslations(language) })()

  return { language, direction, t, changeLanguage, isReady }
}
