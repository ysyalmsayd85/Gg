import { describe, it, expect, beforeEach } from 'vitest'
import { useVocabularyStore } from '@/lib/stores/vocabulary-store'
import type { VocabularyWord } from '@/lib/types/vocabulary'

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
    srs: {
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      nextReview: new Date('2026-01-01T00:00:00Z').toISOString(),
      lastReview: new Date('2026-01-01T00:00:00Z').toISOString(),
    },
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    reviewCount: 0,
    correctCount: 0,
    ...overrides,
  }
}

const EMPTY_STATS = { total: 0, new: 0, learning: 0, due: 0, difficult: 0, mastered: 0, reviewedToday: 0, streak: 0 }

describe('vocabulary-store', () => {
  beforeEach(() => {
    useVocabularyStore.setState({
      words: [],
      stats: { ...EMPTY_STATS },
      loading: false,
      error: null,
      searchQuery: '',
      statusFilter: 'all',
      bookFilter: 'all',
      languageFilter: 'all',
      sortBy: 'date',
    })
  })

  it('addWord prepends and increments total/new stats', () => {
    useVocabularyStore.getState().addWord(makeWord({ id: 'w1', word: 'كتاب' }))
    const s = useVocabularyStore.getState()
    expect(s.words).toHaveLength(1)
    expect(s.stats.total).toBe(1)
    expect(s.stats.new).toBe(1)
  })

  it('removeWord decrements stats for the word status', () => {
    useVocabularyStore.getState().addWord(makeWord({ id: 'w1', word: 'كتاب', status: 'learning' }))
    useVocabularyStore.getState().removeWord('w1')
    const s = useVocabularyStore.getState()
    expect(s.words).toHaveLength(0)
    expect(s.stats.total).toBe(0)
    expect(s.stats.learning).toBe(0)
  })

  it('removeWord is a no-op for unknown ids', () => {
    useVocabularyStore.getState().addWord(makeWord({ id: 'w1', word: 'كتاب' }))
    useVocabularyStore.getState().removeWord('missing')
    expect(useVocabularyStore.getState().words).toHaveLength(1)
    expect(useVocabularyStore.getState().stats.total).toBe(1)
  })

  it('updateWord patches a word by id', () => {
    useVocabularyStore.getState().addWord(makeWord({ id: 'w1', word: 'كتاب' }))
    useVocabularyStore.getState().updateWord('w1', { difficulty: 3, translation: 'book' })
    const w = useVocabularyStore.getState().words[0]
    expect(w.difficulty).toBe(3)
    expect(w.translation).toBe('book')
  })

  it('updateWordSrs moves stats between statuses and tracks review/correct counts', () => {
    useVocabularyStore.getState().addWord(makeWord({ id: 'w1', word: 'كتاب', status: 'new' }))
    useVocabularyStore.getState().updateWordSrs(
      'w1',
      { easeFactor: 2.6, interval: 6, repetitions: 1, nextReview: '2026-02-01T00:00:00Z' },
      'learning',
    )
    const s = useVocabularyStore.getState()
    expect(s.stats.new).toBe(0)
    expect(s.stats.learning).toBe(1)
    expect(s.stats.reviewedToday).toBe(1)
    const w = s.words[0]
    expect(w.status).toBe('learning')
    expect(w.reviewCount).toBe(1)
    expect(w.correctCount).toBe(1)
  })

  it('updateWordSrs does not count an "again" answer as correct', () => {
    useVocabularyStore.getState().addWord(makeWord({ id: 'w1', word: 'كتاب' }))
    useVocabularyStore.getState().updateWordSrs(
      'w1',
      { easeFactor: 2.3, interval: 1, repetitions: 0, nextReview: '2026-01-02T00:00:00Z', lastAnswer: 'again' },
      'due',
    )
    expect(useVocabularyStore.getState().words[0].correctCount).toBe(0)
  })

  it('updateWordSrs is a no-op for unknown ids', () => {
    useVocabularyStore.getState().updateWordSrs('missing', {} as never, 'learning')
    expect(useVocabularyStore.getState().words).toHaveLength(0)
    expect(useVocabularyStore.getState().stats.reviewedToday).toBe(0)
  })

  it('hasWord matches case-insensitively', () => {
    useVocabularyStore.getState().addWord(makeWord({ id: 'w1', word: 'Kitab' }))
    expect(useVocabularyStore.getState().hasWord('kitab')).toBe(true)
    expect(useVocabularyStore.getState().hasWord('other')).toBe(false)
  })

  it('getFilteredWords filters by search across word/translation/book title', () => {
    useVocabularyStore.setState({
      words: [
        makeWord({ id: 'w1', word: 'kitab', translation: 'كتاب' }),
        makeWord({ id: 'w2', word: 'qalam', translation: 'قلم', bookTitle: 'الكتاب الكبير' }),
      ],
    })
    useVocabularyStore.getState().setSearchQuery('qalam')
    expect(useVocabularyStore.getState().getFilteredWords().map((w) => w.id)).toEqual(['w2'])

    useVocabularyStore.getState().setSearchQuery('الكتاب')
    expect(useVocabularyStore.getState().getFilteredWords().map((w) => w.id)).toEqual(['w2'])
  })

  it('getFilteredWords filters by status and book and language', () => {
    useVocabularyStore.setState({
      words: [
        makeWord({ id: 'w1', word: 'a', bookId: 'b1', sourceLanguage: 'ar', status: 'new' }),
        makeWord({ id: 'w2', word: 'b', bookId: 'b2', sourceLanguage: 'ur', status: 'learning' }),
      ],
    })
    useVocabularyStore.getState().setStatusFilter('new')
    expect(useVocabularyStore.getState().getFilteredWords().map((w) => w.id)).toEqual(['w1'])

    useVocabularyStore.getState().setStatusFilter('all')
    useVocabularyStore.getState().setBookFilter('b2')
    expect(useVocabularyStore.getState().getFilteredWords().map((w) => w.id)).toEqual(['w2'])

    useVocabularyStore.getState().setBookFilter('all')
    useVocabularyStore.getState().setLanguageFilter('ar')
    expect(useVocabularyStore.getState().getFilteredWords().map((w) => w.id)).toEqual(['w1'])
  })

  it('getFilteredWords sorts by each sort mode', () => {
    useVocabularyStore.setState({
      words: [
        makeWord({ id: 'w1', word: 'zebra', status: 'due', createdAt: '2026-01-01T00:00:00Z', srs: { easeFactor: 2.5, interval: 1, repetitions: 1, nextReview: '2026-03-01T00:00:00Z' } }),
        makeWord({ id: 'w2', word: 'apple', status: 'mastered', createdAt: '2026-02-01T00:00:00Z', srs: { easeFactor: 2.5, interval: 1, repetitions: 1, nextReview: '2026-02-01T00:00:00Z' } }),
      ],
    })

    useVocabularyStore.getState().setSortBy('alphabetical')
    expect(useVocabularyStore.getState().getFilteredWords().map((w) => w.id)).toEqual(['w2', 'w1'])

    useVocabularyStore.getState().setSortBy('status')
    expect(useVocabularyStore.getState().getFilteredWords().map((w) => w.id)).toEqual(['w1', 'w2'])

    useVocabularyStore.getState().setSortBy('nextReview')
    expect(useVocabularyStore.getState().getFilteredWords().map((w) => w.id)).toEqual(['w2', 'w1'])

    useVocabularyStore.getState().setSortBy('date')
    expect(useVocabularyStore.getState().getFilteredWords().map((w) => w.id)).toEqual(['w2', 'w1'])
  })

  it('getUniqueBooks dedupes by book id and skips missing titles', () => {
    useVocabularyStore.setState({
      words: [
        makeWord({ id: 'w1', word: 'a', bookId: 'b1', bookTitle: 'First' }),
        makeWord({ id: 'w2', word: 'b', bookId: 'b1', bookTitle: 'First' }),
        makeWord({ id: 'w3', word: 'c', bookId: 'b2', bookTitle: 'Second' }),
        makeWord({ id: 'w4', word: 'd' }),
      ],
    })
    expect(useVocabularyStore.getState().getUniqueBooks()).toEqual([
      { id: 'b1', title: 'First' },
      { id: 'b2', title: 'Second' },
    ])
  })

  it('getUniqueLanguages collects distinct source languages', () => {
    useVocabularyStore.setState({
      words: [
        makeWord({ id: 'w1', word: 'a', sourceLanguage: 'ar' }),
        makeWord({ id: 'w2', word: 'b', sourceLanguage: 'ar' }),
        makeWord({ id: 'w3', word: 'c', sourceLanguage: 'ur' }),
      ],
    })
    expect(useVocabularyStore.getState().getUniqueLanguages().sort()).toEqual(['ar', 'ur'])
  })
})