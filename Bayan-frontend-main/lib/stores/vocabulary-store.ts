'use client'

import { create } from 'zustand'
import type { VocabularyWord, VocabularyStats, LearningStatus, SrsData } from '@/lib/types/vocabulary'

export interface VocabularyStore {
  words: VocabularyWord[]
  stats: VocabularyStats
  loading: boolean
  error: string | null
  searchQuery: string
  statusFilter: LearningStatus | 'all'
  bookFilter: string | 'all'
  languageFilter: string | 'all'
  sortBy: 'date' | 'alphabetical' | 'status' | 'nextReview'

  setWords: (words: VocabularyWord[]) => void
  setStats: (stats: VocabularyStats) => void
  setLoading: (v: boolean) => void
  setError: (e: string | null) => void
  setSearchQuery: (q: string) => void
  setStatusFilter: (f: LearningStatus | 'all') => void
  setBookFilter: (f: string | 'all') => void
  setLanguageFilter: (f: string | 'all') => void
  setSortBy: (s: 'date' | 'alphabetical' | 'status' | 'nextReview') => void

  addWord: (word: VocabularyWord) => void
  removeWord: (id: string) => void
  updateWord: (id: string, patch: Partial<VocabularyWord>) => void
  updateWordSrs: (id: string, srs: SrsData, status: LearningStatus) => void
  hasWord: (word: string) => boolean

  getFilteredWords: () => VocabularyWord[]
  getUniqueBooks: () => { id: string; title: string }[]
  getUniqueLanguages: () => string[]
}

const STATUS_ORDER: Record<LearningStatus, number> = {
  new: 0,
  learning: 1,
  due: 2,
  difficult: 3,
  mastered: 4,
}

export const useVocabularyStore = create<VocabularyStore>((set, get) => ({
  words: [],
  stats: { total: 0, new: 0, learning: 0, due: 0, difficult: 0, mastered: 0, reviewedToday: 0, streak: 0 },
  loading: false,
  error: null,
  searchQuery: '',
  statusFilter: 'all',
  bookFilter: 'all',
  languageFilter: 'all',
  sortBy: 'date',

  setWords: (words) => set({ words }),
  setStats: (stats) => set({ stats }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setBookFilter: (bookFilter) => set({ bookFilter }),
  setLanguageFilter: (languageFilter) => set({ languageFilter }),
  setSortBy: (sortBy) => set({ sortBy }),

  addWord: (word) => set((s) => ({
    words: [word, ...s.words],
    stats: { ...s.stats, total: s.stats.total + 1, new: s.stats.new + 1 },
  })),

  removeWord: (id) => set((s) => {
    const word = s.words.find((w) => w.id === id)
    if (!word) return s
    const stats = { ...s.stats, total: s.stats.total - 1 }
    if (word.status in stats) {
      stats[word.status as keyof typeof stats] = Math.max(0, (stats[word.status as keyof typeof stats] as number) - 1)
    }
    return { words: s.words.filter((w) => w.id !== id), stats }
  }),

  updateWord: (id, patch) => set((s) => ({
    words: s.words.map((w) => (w.id === id ? { ...w, ...patch } : w)),
  })),

  updateWordSrs: (id, srs, status) => set((s) => {
    const oldWord = s.words.find((w) => w.id === id)
    if (!oldWord) return s
    const newStats = { ...s.stats }
    if (oldWord.status in newStats) {
      newStats[oldWord.status as keyof typeof newStats] = Math.max(
        0,
        (newStats[oldWord.status as keyof typeof newStats] as number) - 1,
      )
    }
    newStats.reviewedToday = newStats.reviewedToday + 1
    if (status in newStats) {
      newStats[status as keyof typeof newStats] = (newStats[status as keyof typeof newStats] as number) + 1
    }
    return {
      words: s.words.map((w) => (w.id === id ? { ...w, srs, status, reviewCount: w.reviewCount + 1, correctCount: w.correctCount + (srs.lastAnswer !== 'again' ? 1 : 0) } : w)),
      stats: newStats,
    }
  }),

  hasWord: (word) => get().words.some((w) => w.word.toLowerCase() === word.toLowerCase()),

  getFilteredWords: () => {
    const { words, searchQuery, statusFilter, bookFilter, languageFilter, sortBy } = get()
    let filtered = [...words]

    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (w) =>
          w.word.toLowerCase().includes(q) ||
          w.translation.toLowerCase().includes(q) ||
          w.bookTitle?.toLowerCase().includes(q),
      )
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((w) => w.status === statusFilter)
    }

    if (bookFilter !== 'all') {
      filtered = filtered.filter((w) => w.bookId === bookFilter)
    }

    if (languageFilter !== 'all') {
      filtered = filtered.filter((w) => w.sourceLanguage === languageFilter)
    }

    switch (sortBy) {
      case 'alphabetical':
        filtered.sort((a, b) => a.word.localeCompare(b.word))
        break
      case 'status':
        filtered.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
        break
      case 'nextReview':
        filtered.sort((a, b) => new Date(a.srs.nextReview).getTime() - new Date(b.srs.nextReview).getTime())
        break
      case 'date':
      default:
        filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    }

    return filtered
  },

  getUniqueBooks: () => {
    const { words } = get()
    const seen = new Map<string, string>()
    for (const w of words) {
      if (w.bookId && w.bookTitle && !seen.has(w.bookId)) {
        seen.set(w.bookId, w.bookTitle)
      }
    }
    return Array.from(seen.entries()).map(([id, title]) => ({ id, title }))
  },

  getUniqueLanguages: () => {
    const { words } = get()
    return [...new Set(words.map((w) => w.sourceLanguage))]
  },
}))
