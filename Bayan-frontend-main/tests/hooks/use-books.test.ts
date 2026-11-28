import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useBooks } from '@/lib/hooks/use-books'
import { useBookStore } from '@/lib/stores/book-store'

vi.mock('@/lib/api/books', () => ({
  booksApi: { getCategories: vi.fn(), searchBooks: vi.fn() },
}))

describe('useBooks', () => {
  beforeEach(() => {
    useBookStore.setState({
      categories: [], trendingBooks: [], categoriesLoading: true, booksLoading: true, error: null,
    })
  })

  it('returns store state and refresh function', () => {
    const { result } = renderHook(() => useBooks())
    expect(result.current.categories).toEqual([])
    expect(result.current.trendingBooks).toEqual([])
    expect(typeof result.current.refresh).toBe('function')
  })

  it('calls fetchCategories and fetchTrendingBooks on mount', async () => {
    const fetchCategoriesSpy = vi.fn()
    const fetchTrendingSpy = vi.fn()
    useBookStore.setState({
      categories: [],
      trendingBooks: [],
      categoriesLoading: false,
      booksLoading: false,
      error: null,
      fetchCategories: fetchCategoriesSpy,
      fetchTrendingBooks: fetchTrendingSpy,
    })

    renderHook(() => useBooks())

    await waitFor(() => {
      expect(fetchCategoriesSpy).toHaveBeenCalled()
      expect(fetchTrendingSpy).toHaveBeenCalled()
    })
  })
})
