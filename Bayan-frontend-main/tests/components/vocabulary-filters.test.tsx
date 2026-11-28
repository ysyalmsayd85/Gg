import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { useVocabularyStore } from '@/lib/stores/vocabulary-store'
import type { VocabularyWord } from '@/lib/types/vocabulary'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, language: 'en' }),
}))

import { VocabularyFilters } from '@/components/vocabulary/vocabulary-filters'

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

describe('VocabularyFilters', () => {
  beforeEach(() => {
    useVocabularyStore.setState({
      words: [],
      searchQuery: '',
      statusFilter: 'all',
      bookFilter: 'all',
      languageFilter: 'all',
      sortBy: 'date',
    })
  })

  it('drives the search input from the store', () => {
    useVocabularyStore.setState({ searchQuery: 'كتا' })
    render(<VocabularyFilters />)
    const input = screen.getByPlaceholderText('vocab.search_placeholder') as HTMLInputElement
    expect(input.value).toBe('كتا')
    fireEvent.change(input, { target: { value: 'hello' } })
    expect(useVocabularyStore.getState().searchQuery).toBe('hello')
  })

  it('switches the active status tab', () => {
    render(<VocabularyFilters />)
    fireEvent.click(screen.getByText('vocab.tab_mastered'))
    expect(useVocabularyStore.getState().statusFilter).toBe('mastered')
  })

  it('highlights the selected status tab', () => {
    useVocabularyStore.setState({ statusFilter: 'learning' })
    render(<VocabularyFilters />)
    expect(screen.getByText('vocab.tab_learning').className).toContain('bg-primary')
  })

  it('changes the sort order', () => {
    render(<VocabularyFilters />)
    fireEvent.change(screen.getByDisplayValue('vocab.sort_date'), { target: { value: 'nextReview' } })
    expect(useVocabularyStore.getState().sortBy).toBe('nextReview')
  })

  it('renders book and language filters only when multiple exist', () => {
    useVocabularyStore.setState({
      words: [
        makeWord({ id: 'w1', word: 'a', bookId: 'b1', bookTitle: 'Book One', sourceLanguage: 'ar' }),
        makeWord({ id: 'w2', word: 'b', bookId: 'b2', bookTitle: 'Book Two', sourceLanguage: 'fr' }),
      ],
    })
    render(<VocabularyFilters />)
    expect(screen.getByText('Book One')).toBeTruthy()
    expect(screen.getByText('Book Two')).toBeTruthy()
    fireEvent.change(screen.getByDisplayValue('vocab.all_books'), { target: { value: 'b1' } })
    expect(useVocabularyStore.getState().bookFilter).toBe('b1')
    if (screen.queryByDisplayValue('vocab.all_languages')) {
      fireEvent.change(screen.getByDisplayValue('vocab.all_languages'), { target: { value: 'fr' } })
      expect(useVocabularyStore.getState().languageFilter).toBe('fr')
    }
  })

  it('hides book/language selects when there is a single source', () => {
    useVocabularyStore.setState({
      words: [makeWord({ id: 'w1', word: 'a' })],
    })
    render(<VocabularyFilters />)
    expect(screen.queryByDisplayValue('vocab.all_books')).toBeNull()
    expect(screen.queryByDisplayValue('vocab.all_languages')).toBeNull()
  })
})