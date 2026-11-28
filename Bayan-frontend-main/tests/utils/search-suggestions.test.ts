import { describe, it, expect } from 'vitest'
import { deriveSuggestionsFromBooks } from '@/lib/utils/search-suggestions'
import type { Book } from '@/lib/types/explore'

function book(overrides: Partial<Book>): Book {
  return {
    id: '1',
    title: 'Title',
    author: 'Author',
    category: 'Cat',
    categoryColor: '#000',
    cover: '',
    rating: 0,
    year: 2000,
    language: 'ar',
    ...overrides,
  }
}

describe('deriveSuggestionsFromBooks', () => {
  it('returns empty array for no books', () => {
    expect(deriveSuggestionsFromBooks([])).toEqual([])
  })

  it('derives title and author suggestions from books', () => {
    const suggestions = deriveSuggestionsFromBooks([
      book({ id: '1', title: 'الكيمياء', author: 'أحمد' }),
    ])
    expect(suggestions).toEqual([
      { id: 'live-0', label: 'الكيمياء', type: 'book' },
      { id: 'live-1', label: 'أحمد', type: 'author' },
    ])
  })

  it('deduplicates labels case-insensitively across books', () => {
    const suggestions = deriveSuggestionsFromBooks([
      book({ id: '1', title: 'Poetry', author: 'Sara' }),
      book({ id: '2', title: 'poetry', author: 'sara' }),
      book({ id: '3', title: 'History', author: 'Omar' }),
    ])
    expect(suggestions.map((s) => s.label)).toEqual(['Poetry', 'Sara', 'History', 'Omar'])
  })

  it('skips blank titles and authors', () => {
    const suggestions = deriveSuggestionsFromBooks([
      book({ id: '1', title: '  ', author: '' }),
      book({ id: '2', title: 'Real', author: 'Someone' }),
    ])
    expect(suggestions.map((s) => s.label)).toEqual(['Real', 'Someone'])
  })

  it('respects the limit', () => {
    const books = Array.from({ length: 10 }, (_, i) =>
      book({ id: String(i), title: `T${i}`, author: `A${i}` }),
    )
    expect(deriveSuggestionsFromBooks(books, 5)).toHaveLength(5)
    expect(deriveSuggestionsFromBooks(books)).toHaveLength(8)
  })
})
