'use client'

import { useCallback, useRef } from 'react'
import { useReaderStore, type TranslationState } from '@/lib/stores/reader-store'
import { readerApi } from '@/lib/api/reader'
import { isFeatureEnabled } from '@/lib/feature-flags'
import { useTranslationTarget } from './use-translation-target'
import { setCachedTranslation } from '@/lib/utils/translation-cache'
import type { TranslationPopupData } from '@/lib/types/vocabulary'

type CacheEntry = TranslationPopupData & { translatedText: string }

// FP-3.4: cache key is {text}|{target}|{has_context} — word-only ("word")
// lookups and paragraph-context ("ctx") lookups live in separate buckets so a
// context-disambiguated translation never poisons the plain word lookup.
function cacheKey(text: string, to: string, hasContext: boolean): string {
  return `${text}|${to}|${hasContext ? 'ctx' : 'word'}`
}

const inMemoryCache = new Map<string, CacheEntry>()

function hasContext(options?: {
  sentence?: string
  paragraph?: string
  bookTitle?: string
  bookAuthor?: string
}): boolean {
  return Boolean(options && (options.sentence || options.paragraph || options.bookTitle || options.bookAuthor))
}

export function useTranslationEnhanced() {
  const { effectiveTarget } = useTranslationTarget()
  // TRANSLATION_ENHANCED gates the rich metadata (phonetic, part-of-speech,
  // definitions, examples, alternatives, root, audio). When off, we still
  // translate to plain translated_text but drop the enriched panel fields.
  const enhanced = isFeatureEnabled('TRANSLATION_ENHANCED')
  const translation = useReaderStore((s) => s.translation)
  const setTranslation = useReaderStore((s) => s.setTranslation)
  const clearTranslation = useReaderStore((s) => s.clearTranslation)
  const abortRef = useRef<AbortController | null>(null)

  const applyEntry = useCallback(
    (text: string, entry: CacheEntry) => {
      setTranslation({
        selectedText: text,
        translatedText: entry.translatedText,
        isTranslating: false,
        error: null,
        sourceLanguage: entry.sourceLanguage,
        phonetic: entry.phonetic,
        partOfSpeech: entry.partOfSpeech,
        definitions: entry.definitions,
        examples: entry.examples,
        alternatives: entry.alternatives,
        difficulty: entry.difficulty,
        root: entry.root,
        audioUrls: entry.audioUrls,
      })
    },
    [setTranslation],
  )

  const translateWord = useCallback(
    async (
      text: string,
      options?: {
        targetLanguage?: string
        sourceLanguage?: string
        sentence?: string
        paragraph?: string
        bookTitle?: string
        bookAuthor?: string
      },
    ) => {
      // FP-3.3: default target = explicit override, else the app language.
      const to = options?.targetLanguage ?? effectiveTarget
      const from = options?.sourceLanguage ?? 'auto'
      const ctx = hasContext(options)
      const key = cacheKey(text, to, ctx)
      const ctxObj =
        ctx && options
          ? {
              sentence: options.sentence,
              paragraph: options.paragraph,
              book_title: options.bookTitle,
              book_author: options.bookAuthor,
            }
          : undefined

      // FP-3.4: word-only and context lookups are cached separately. Check the
      // in-memory cache first (fast path for rapid taps / repeat taps).
      const cached = inMemoryCache.get(key)
      if (cached) {
        applyEntry(text, cached)
        return
      }

      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setTranslation({
        selectedText: text,
        isTranslating: true,
        error: null,
        sourceLanguage: from,
        phonetic: undefined,
        partOfSpeech: undefined,
        definitions: undefined,
        examples: undefined,
        alternatives: undefined,
        difficulty: undefined,
        root: undefined,
        audioUrls: undefined,
      })

      try {
        // Pass the AbortSignal so an in-flight translation is actually
        // cancelled when the selection changes.
        const result = await readerApi.translateText(
          text,
          to,
          from === 'auto' ? undefined : from,
          ctxObj,
          controller.signal,
        )

        if (controller.signal.aborted) return

        const entry: CacheEntry = {
          word: text,
          translation: result.translated_text,
          translatedText: result.translated_text,
          sourceLanguage: result.source_language as CacheEntry['sourceLanguage'],
          targetLanguage: (result.target_language ?? to) as CacheEntry['targetLanguage'],
          phonetic: enhanced ? result.phonetic : undefined,
          partOfSpeech: enhanced ? result.part_of_speech : undefined,
          definitions: enhanced ? result.definitions : undefined,
          examples: enhanced ? result.examples : undefined,
          alternatives: enhanced ? result.alternatives : undefined,
          difficulty: enhanced ? result.difficulty : undefined,
          root: enhanced ? result.root : undefined,
          audioUrls: enhanced ? result.audio_urls : undefined,
        }

        inMemoryCache.set(key, entry)
        // FP-3.4: mirror into the 7-day IndexedDB cache (best-effort).
        void setCachedTranslation(text, to, entry, ctx)

        applyEntry(text, entry)
      } catch {
        if (controller.signal.aborted) return
        setTranslation({ isTranslating: false, error: 'translation_error' })
      }
    },
    [effectiveTarget, enhanced, applyEntry, setTranslation],
  )

  const getCachedTranslation = useCallback(
    (text: string, to?: string, hasCtx = false): CacheEntry | null => {
      return inMemoryCache.get(cacheKey(text, to ?? effectiveTarget, hasCtx)) ?? null
    },
    [effectiveTarget],
  )

  return {
    ...translation,
    translateWord,
    getCachedTranslation,
    clearTranslation,
  } as Omit<TranslationState, 'selectedText' | 'translatedText' | 'isTranslating' | 'error'> & {
    selectedText: string
    translatedText: string
    isTranslating: boolean
    error: string | null
    phonetic?: string
    partOfSpeech?: string
    definitions?: TranslationState['definitions']
    examples?: TranslationState['examples']
    alternatives?: TranslationState['alternatives']
    difficulty?: number
    root?: string
    audioUrls?: TranslationState['audioUrls']
    translateWord: (
      text: string,
      options?: {
        targetLanguage?: string
        sourceLanguage?: string
        sentence?: string
        paragraph?: string
        bookTitle?: string
        bookAuthor?: string
      },
    ) => Promise<void>
    getCachedTranslation: (text: string, to?: string, hasCtx?: boolean) => CacheEntry | null
    clearTranslation: () => void
  }
}
