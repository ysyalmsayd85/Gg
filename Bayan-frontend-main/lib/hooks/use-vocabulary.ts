'use client'

import { useCallback, useEffect, useState } from 'react'
import { useVocabularyStore } from '@/lib/stores/vocabulary-store'
import { vocabularyApi } from '@/lib/api/vocabulary'
import { calculateSrsReview, computeStatus } from '@/lib/utils/srs'
import type { VocabularyWord, SrsAnswer } from '@/lib/types/vocabulary'
import type { HighlightAnchor } from '@/lib/types/reader'
import type { LanguageCode } from '@/lib/stores/language-store'

export function useVocabulary() {
  const {
    words, stats, loading, error,
    setWords, setStats, setLoading, setError,
    addWord: storeAddWord, removeWord: storeRemoveWord, updateWord: storeUpdateWord, updateWordSrs: storeUpdateWordSrs,
    hasWord: _storeHasWord,
  } = useVocabularyStore()

  const [dueWords, setDueWords] = useState<VocabularyWord[]>([])

  const fetchWords = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await vocabularyApi.listWords({ limit: 100 })
      setWords(result.words)
      setStats(result.stats)
    } catch {
      setError('Failed to load vocabulary')
    } finally {
      setLoading(false)
    }
  }, [setWords, setStats, setLoading, setError])

  useEffect(() => {
    fetchWords()
  }, [fetchWords])

  const saveWord = useCallback(
    async (data: {
      word: string
      translation: string
      sourceLanguage: LanguageCode
      targetLanguage: LanguageCode
      bookId?: string
      bookTitle?: string
      sentence?: string
      paragraphIndex?: number
      page?: number
      anchor?: HighlightAnchor
      chapterTitle?: string
      phonetic?: string
      partOfSpeech?: string
    }) => {
      const existing = useVocabularyStore.getState().words.find(
        (w) => w.word.toLowerCase() === data.word.toLowerCase() && w.sourceLanguage === data.sourceLanguage,
      )
      if (existing) {
        // Word already saved — PATCH the server with the (possibly new)
        // sentence so the re-save is not a local-only no-op.
        const updated = await vocabularyApi.updateWord(existing.id, { sentence: data.sentence })
        storeUpdateWord(existing.id, { updatedAt: new Date().toISOString(), sentence: data.sentence })
        return updated
      }
      const saved = await vocabularyApi.saveWord(data)
      storeAddWord(saved)
      return saved
    },
    [storeAddWord, storeUpdateWord],
  )

  const removeWord = useCallback(
    async (id: string) => {
      storeRemoveWord(id)
      try {
        await vocabularyApi.deleteWord(id)
      } catch {
        fetchWords()
      }
    },
    [storeRemoveWord, fetchWords],
  )

  const isWordSaved = useCallback(
    (word: string) => {
      return useVocabularyStore.getState().hasWord(word)
    },
    [],
  )

  const fetchDueWords = useCallback(async (limit = 20) => {
    try {
      const words = await vocabularyApi.getDueWords(limit)
      setDueWords(words)
      return words
    } catch {
      return []
    }
  }, [])

  const submitReview = useCallback(
    async (wordId: string, answer: SrsAnswer) => {
      const word = useVocabularyStore.getState().words.find((w) => w.id === wordId)
      if (!word) return null
      const newSrs = calculateSrsReview(word.srs, answer)
      const newStatus = computeStatus(newSrs, word.status)
      storeUpdateWordSrs(wordId, newSrs, newStatus)
      try {
        await vocabularyApi.submitReview(wordId, answer)
      } catch {
        fetchWords()
      }
      return { srs: newSrs, status: newStatus }
    },
    [storeUpdateWordSrs, fetchWords],
  )

  return {
    words,
    stats,
    loading,
    error,
    dueWords,
    fetchWords,
    fetchDueWords,
    saveWord,
    removeWord,
    submitReview,
    isWordSaved,
  }
}
