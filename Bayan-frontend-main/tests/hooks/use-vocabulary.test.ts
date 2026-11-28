import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useVocabularyStore } from '@/lib/stores/vocabulary-store'
import type { VocabularyWord } from '@/lib/types/vocabulary'

const listWords = vi.fn()
const updateWord = vi.fn()
const saveWord = vi.fn()
const deleteWord = vi.fn()
const getDueWords = vi.fn()
const submitReview = vi.fn()

vi.mock('@/lib/api/vocabulary', () => ({
  vocabularyApi: {
    listWords: (...args: unknown[]) => listWords(...args),
    updateWord: (...args: unknown[]) => updateWord(...args),
    saveWord: (...args: unknown[]) => saveWord(...args),
    deleteWord: (...args: unknown[]) => deleteWord(...args),
    getDueWords: (...args: unknown[]) => getDueWords(...args),
    submitReview: (...args: unknown[]) => submitReview(...args),
  },
}))

import { useVocabulary } from '@/lib/hooks/use-vocabulary'

function makeWord(overrides: Partial<VocabularyWord> & Pick<VocabularyWord, 'id' | 'word'>): VocabularyWord {
  return {
    id: overrides.id,
    userId: 'u1',
    word: overrides.word,
    translation: 'ترجمة',
    sourceLanguage: 'ar',
    targetLanguage: 'en',
    status: 'new',
    difficulty: 1,
    srs: { easeFactor: 2.5, interval: 0, repetitions: 0, nextReview: '2026-01-01T00:00:00Z' },
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    reviewCount: 0,
    correctCount: 0,
    ...overrides,
  }
}

const STATS = { total: 1, new: 1, learning: 0, due: 0, difficult: 0, mastered: 0, reviewedToday: 0, streak: 0 }

describe('useVocabulary', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useVocabularyStore.setState({
      words: [],
      stats: { total: 0, new: 0, learning: 0, due: 0, difficult: 0, mastered: 0, reviewedToday: 0, streak: 0 },
      loading: false,
      error: null,
      searchQuery: '',
      statusFilter: 'all',
      bookFilter: 'all',
      languageFilter: 'all',
      sortBy: 'date',
    })
  })

  it('loads words and stats on mount', async () => {
    listWords.mockResolvedValue({ words: [makeWord({ id: 'w1', word: 'كتاب' })], total: 1, stats: STATS })
    const { result } = renderHook(() => useVocabulary())

    await waitFor(() => expect(result.current.words).toHaveLength(1))
    expect(listWords).toHaveBeenCalledWith({ limit: 100 })
    expect(result.current.stats.total).toBe(1)
    expect(result.current.loading).toBe(false)
  })

  it('reports an error when the initial load fails', async () => {
    listWords.mockRejectedValue(new Error('boom'))
    const { result } = renderHook(() => useVocabulary())

    await waitFor(() => expect(result.current.error).toBe('Failed to load vocabulary'))
    expect(result.current.loading).toBe(false)
  })

  it('saves a brand-new word through the API and updates the store', async () => {
    listWords.mockResolvedValue({ words: [], total: 0, stats: { ...STATS, total: 0, new: 0 } })
    const saved = makeWord({ id: 'w9', word: 'جديد' })
    saveWord.mockResolvedValue(saved)
    const { result } = renderHook(() => useVocabulary())

    await act(async () => {
      await result.current.saveWord({ word: 'جديد', translation: 'new', sourceLanguage: 'ar', targetLanguage: 'en' })
    })

    expect(saveWord).toHaveBeenCalled()
    expect(useVocabularyStore.getState().words.some((w) => w.id === 'w9')).toBe(true)
  })

  it('patches an existing word instead of duplicating', async () => {
    useVocabularyStore.setState({ words: [makeWord({ id: 'w1', word: 'كتاب' })] })
    updateWord.mockResolvedValue(makeWord({ id: 'w1', word: 'كتاب' }))
    const { result } = renderHook(() => useVocabulary())

    await act(async () => {
      await result.current.saveWord({
        word: 'كتاب',
        translation: 'book',
        sourceLanguage: 'ar',
        targetLanguage: 'en',
        sentence: 'قال الكتاب',
      })
    })

    expect(updateWord).toHaveBeenCalledWith('w1', { sentence: 'قال الكتاب' })
    expect(useVocabularyStore.getState().words).toHaveLength(1)
  })

  it('removes a word locally then deletes it server-side', async () => {
    useVocabularyStore.setState({ words: [makeWord({ id: 'w1', word: 'كتاب' })] })
    deleteWord.mockResolvedValue(undefined)
    const { result } = renderHook(() => useVocabulary())

    await act(async () => {
      await result.current.removeWord('w1')
    })
    expect(deleteWord).toHaveBeenCalledWith('w1')
    expect(useVocabularyStore.getState().words).toHaveLength(0)
  })

  it('re-fetches when a delete fails', async () => {
    useVocabularyStore.setState({ words: [makeWord({ id: 'w1', word: 'كتاب' })] })
    listWords.mockRejectedValueOnce(new Error('mount'))
    listWords.mockResolvedValueOnce({ words: [], total: 0, stats: { ...STATS, total: 0, new: 0 } })
    deleteWord.mockRejectedValue(new Error('nope'))
    const { result } = renderHook(() => useVocabulary())

    await act(async () => {
      await result.current.removeWord('w1')
    })
    expect(result.current.words).toHaveLength(0)
  })

  it('fetches due words on demand', async () => {
    getDueWords.mockResolvedValue([makeWord({ id: 'w2', word: 'قلم' })])
    const { result } = renderHook(() => useVocabulary())

    await act(async () => {
      await result.current.fetchDueWords(5)
    })
    expect(result.current.dueWords).toHaveLength(1)
    expect(getDueWords).toHaveBeenCalledWith(5)
  })

  it('returns an empty array when fetching due words fails', async () => {
    getDueWords.mockRejectedValue(new Error('boom'))
    const { result } = renderHook(() => useVocabulary())

    let words: VocabularyWord[] | null = null
    await act(async () => {
      words = await result.current.fetchDueWords()
    })
    expect(words).toEqual([])
  })

  it('submits a review and updates the local SRS state', async () => {
    useVocabularyStore.setState({ words: [makeWord({ id: 'w1', word: 'كتاب' })] })
    submitReview.mockResolvedValue({ next_review: '2026-02-01T00:00:00Z', interval: 1, ease_factor: 2.5 })
    const { result } = renderHook(() => useVocabulary())

    await act(async () => {
      await result.current.submitReview('w1', 'good')
    })

    const word = useVocabularyStore.getState().words[0]
    expect(word.srs.repetitions).toBe(1)
    expect(word.status).not.toBe('new')
    expect(submitReview).toHaveBeenCalledWith('w1', 'good')
  })

  it('submits a review and re-fetches when the server call fails', async () => {
    useVocabularyStore.setState({ words: [makeWord({ id: 'w1', word: 'كتاب' })] })
    listWords.mockRejectedValueOnce(new Error('mount'))
    listWords.mockResolvedValueOnce({ words: [], total: 0, stats: { ...STATS, total: 0, new: 0 } })
    submitReview.mockRejectedValue(new Error('nope'))
    const { result } = renderHook(() => useVocabulary())

    await act(async () => {
      await result.current.submitReview('w1', 'good')
    })
    expect(result.current.words).toHaveLength(0)
  })

  it('returns null when reviewing an unknown word', async () => {
    const { result } = renderHook(() => useVocabulary())
    let outcome: unknown = 'sentinel'
    await act(async () => {
      outcome = await result.current.submitReview('ghost', 'good')
    })
    expect(outcome).toBeNull()
  })

  it('isWordSaved checks the store case-insensitively', async () => {
    useVocabularyStore.setState({ words: [makeWord({ id: 'w1', word: 'Kitab' })] })
    const { result } = renderHook(() => useVocabulary())
    expect(result.current.isWordSaved('kitab')).toBe(true)
    expect(result.current.isWordSaved('other')).toBe(false)
  })
})