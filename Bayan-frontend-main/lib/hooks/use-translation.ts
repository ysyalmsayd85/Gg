'use client'

import { useCallback } from 'react'
import { useReaderStore, type TranslationState } from '@/lib/stores/reader-store'
import { readerApi } from '@/lib/api/reader'
import { useTranslationTarget } from './use-translation-target'

const translationCache = new Map<string, string>()

function cacheKey(text: string, from: string, to: string, hasContext: boolean): string {
  return `${from}:${to}:${text}|${hasContext ? 'ctx' : 'word'}`
}

export function useTranslation() {
  const { effectiveTarget } = useTranslationTarget()
  const translation = useReaderStore((s) => s.translation)
  const setTranslation = useReaderStore((s) => s.setTranslation)
  const clearTranslation = useReaderStore((s) => s.clearTranslation)

  const translateText = useCallback(
    async (text: string, targetLanguage?: string, sourceLanguage?: string) => {
      // FP-3.3: default target = explicit override, else the app language.
      const to = targetLanguage ?? effectiveTarget
      const from = sourceLanguage ?? 'auto'
      const hasContext = false
      const cached = translationCache.get(cacheKey(text, from, to, hasContext))
      if (cached) {
        setTranslation({
          selectedText: text,
          translatedText: cached,
          isTranslating: false,
          error: null,
          phonetic: undefined,
          partOfSpeech: undefined,
          audioUrls: undefined,
        })
        return
      }

      // FP-5: a legacy (selection) translation has no rich metadata — clear the
      // enriched fields so a previous word's phonetic/audio can't linger.
      setTranslation({
        selectedText: text,
        isTranslating: true,
        error: null,
        sourceLanguage: from,
        phonetic: undefined,
        partOfSpeech: undefined,
        audioUrls: undefined,
      })
      try {
        const result = await readerApi.translateText(text, to, from === 'auto' ? undefined : from)
        translationCache.set(cacheKey(text, from, to, hasContext), result.translated_text)
        setTranslation({
          translatedText: result.translated_text,
          isTranslating: false,
          error: null,
          phonetic: undefined,
          partOfSpeech: undefined,
          audioUrls: undefined,
        })
      } catch {
        setTranslation({ isTranslating: false, error: 'translation_error' })
      }
    },
    [effectiveTarget, setTranslation],
  )

  return {
    ...translation,
    translateText,
    clearTranslation,
  } as TranslationState & {
    translateText: (text: string, targetLanguage?: string, sourceLanguage?: string) => Promise<void>
    clearTranslation: () => void
  }
}
