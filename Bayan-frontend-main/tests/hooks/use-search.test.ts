import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useSearch, buildSearchParams } from '@/lib/hooks/use-search'
import { useSearchStore } from '@/lib/stores/search-store'
import { useBookStore } from '@/lib/stores/book-store'

vi.mock('@/lib/api/books', () => ({
  booksApi: { searchBooks: vi.fn() },
}))



describe('useSearch', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useSearchStore.setState({
      query: '', results: [], page: 1, pageSize: 25, totalResults: 0, hasNext: false,
      isLoading: false, recentSearches: [], sort: 'relevance', error: null,
      filters: { categories: [], languages: ['ar'], yearRange: [1900, new Date().getFullYear()] },
    })
    useBookStore.setState({ error: null })
  })

  it('returns default search state', () => {
    const { result } = renderHook(() => useSearch())
    expect(result.current.query).toBe('')
    expect(result.current.results).toEqual([])
    expect(result.current.suggestions).toEqual([])
  })

  it('submitSearch immediately performs search and adds recent', async () => {
    const searchBooksMock = vi.fn().mockResolvedValue({ results: [], total: 0, has_next: false })
    useBookStore.setState({ searchBooks: searchBooksMock })

    const { result } = renderHook(() => useSearch())

    await act(async () => {
      await result.current.submitSearch('hello')
    })

    expect(searchBooksMock).toHaveBeenCalled()
    expect(useSearchStore.getState().recentSearches).toContain('hello')
  })

  it('clearSearch resets state', () => {
    useSearchStore.setState({ query: 'test', results: [{ id: 1, title: 'Book' } as any], page: 3, totalResults: 10, hasNext: true })

    const { result } = renderHook(() => useSearch())

    act(() => {
      result.current.clearSearch()
    })

    const s = useSearchStore.getState()
    expect(s.query).toBe('')
    expect(s.results).toEqual([])
    expect(s.page).toBe(1)
  })

  describe('loadMore', () => {
    it('appends the next page and advances page counter', async () => {
      const searchBooksMock = vi
        .fn()
        .mockResolvedValueOnce({
          results: [{ id: 1, title: 'A' }],
          total: 3,
          has_next: true,
        })
        .mockResolvedValueOnce({
          results: [{ id: 2, title: 'B' }],
          total: 3,
          has_next: false,
        })
      useBookStore.setState({ searchBooks: searchBooksMock })

      const { result } = renderHook(() => useSearch())

      await act(async () => {
        await result.current.submitSearch('test')
      })
      await act(async () => {
        await result.current.loadMore()
      })

      expect(searchBooksMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: 'test', page: 2, page_size: 25 }),
      )
      const state = useSearchStore.getState()
      expect(state.page).toBe(2)
      expect(state.results.map((r) => r.id)).toEqual([1, 2])
      expect(state.hasNext).toBe(false)
    })

    it('does nothing when there is no next page', async () => {
      const searchBooksMock = vi.fn().mockResolvedValue({ results: [], total: 0, has_next: false })
      useBookStore.setState({ searchBooks: searchBooksMock })
      useSearchStore.setState({ query: 'test', page: 2, hasNext: false })

      const { result } = renderHook(() => useSearch())

      await act(async () => {
        await result.current.loadMore()
      })

      expect(searchBooksMock).not.toHaveBeenCalled()
      expect(useSearchStore.getState().page).toBe(2)
    })

    it('does nothing while a search is already loading', async () => {
      const searchBooksMock = vi.fn()
      useBookStore.setState({ searchBooks: searchBooksMock })
      useSearchStore.setState({ query: 'test', hasNext: true, isLoading: true })

      const { result } = renderHook(() => useSearch())

      await act(async () => {
        await result.current.loadMore()
      })

      expect(searchBooksMock).not.toHaveBeenCalled()
    })

    it('does nothing when the query is empty', async () => {
      const searchBooksMock = vi.fn()
      useBookStore.setState({ searchBooks: searchBooksMock })
      useSearchStore.setState({ query: '', hasNext: true })

      const { result } = renderHook(() => useSearch())

      await act(async () => {
        await result.current.loadMore()
      })

      expect(searchBooksMock).not.toHaveBeenCalled()
    })

    it('rolls the page back when the request fails', async () => {
      const searchBooksMock = vi.fn().mockRejectedValue(new Error('network'))
      useBookStore.setState({ searchBooks: searchBooksMock })
      useSearchStore.setState({ query: 'test', page: 1, hasNext: true, isLoading: false })

      const { result } = renderHook(() => useSearch())

      await act(async () => {
        await result.current.loadMore()
      })

      expect(useSearchStore.getState().page).toBe(1)
      expect(useSearchStore.getState().isLoading).toBe(false)
    })

    it('records an error when the next page fails', async () => {
      const searchBooksMock = vi.fn().mockRejectedValue(new Error('network'))
      useBookStore.setState({ searchBooks: searchBooksMock })
      useSearchStore.setState({ query: 'test', page: 1, hasNext: true, isLoading: false })

      const { result } = renderHook(() => useSearch())

      await act(async () => {
        await result.current.loadMore()
      })

      expect(useSearchStore.getState().error).toBe('network')
    })
  })

  it('surfaces a failure recorded by the book store as an error state', async () => {
    const searchBooksMock = vi.fn().mockResolvedValue({ results: [], total: 0, has_next: false })
    useBookStore.setState({ searchBooks: searchBooksMock, error: 'Search failed' })

    const { result } = renderHook(() => useSearch())

    await act(async () => {
      await result.current.submitSearch('فقه')
    })

    expect(useSearchStore.getState().error).toBe('Search failed')
    expect(useSearchStore.getState().results).toEqual([])
  })

  it('clears the error on a successful search', async () => {
    const searchBooksMock = vi.fn().mockResolvedValue({
      results: [{ id: 1, title: 'A' }],
      total: 1,
      has_next: false,
    })
    useBookStore.setState({ searchBooks: searchBooksMock, error: 'Search failed' })

    const { result } = renderHook(() => useSearch())

    await act(async () => {
      await result.current.submitSearch('test')
    })

    expect(useSearchStore.getState().error).toBeNull()
    expect(useSearchStore.getState().totalResults).toBe(1)
  })

  it('retrySearch re-runs the current query from page 1', async () => {
    const searchBooksMock = vi.fn().mockResolvedValue({ results: [], total: 0, has_next: false })
    useBookStore.setState({ searchBooks: searchBooksMock })
    useSearchStore.setState({ query: 'test', page: 3, error: 'boom' })

    const { result } = renderHook(() => useSearch())

    await act(async () => {
      await result.current.retrySearch()
    })

    expect(searchBooksMock).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'test', page: 1 }),
    )
  })
})

describe('buildSearchParams', () => {
  beforeEach(() => {
    useSearchStore.setState({
      pageSize: 25,
      sort: 'relevance',
      filters: { categories: [], languages: ['ar'], yearRange: [1900, new Date().getFullYear()] },
    })
  })

  it('sends only base params for a default state', () => {
    expect(buildSearchParams('فقه', 1)).toEqual({ q: 'فقه', page: 1, page_size: 25 })
  })

  it('maps a single selected category to a numeric category_id', () => {
    useSearchStore.setState({
      filters: { categories: ['7'], languages: ['ar'], yearRange: [1900, new Date().getFullYear()] },
    })
    expect(buildSearchParams('q', 1)).toEqual(
      expect.objectContaining({ category_id: 7 }),
    )
  })

  it('serializes multiple selected categories as a comma-separated value', () => {
    useSearchStore.setState({
      filters: { categories: ['3', '7'], languages: ['ar'], yearRange: [1900, new Date().getFullYear()] },
    })
    expect(buildSearchParams('q', 1)).toEqual(
      expect.objectContaining({ category_id: '3,7' }),
    )
  })

  it('omits the default arabic-only language filter', () => {
    useSearchStore.setState({
      filters: { categories: [], languages: ['ar'], yearRange: [1900, new Date().getFullYear()] },
    })
    const params = buildSearchParams('q', 1)
    expect(params.language).toBeUndefined()
  })

  it('sends a single non-arabic language as a scalar value', () => {
    useSearchStore.setState({
      filters: { categories: [], languages: ['en'], yearRange: [1900, new Date().getFullYear()] },
    })
    expect(buildSearchParams('q', 1)).toEqual(expect.objectContaining({ language: 'en' }))
  })

  it('serializes multiple selected languages as a comma-separated value', () => {
    useSearchStore.setState({
      filters: { categories: [], languages: ['ar', 'en'], yearRange: [1900, new Date().getFullYear()] },
    })
    expect(buildSearchParams('q', 1)).toEqual(expect.objectContaining({ language: 'ar,en' }))
  })

  it('includes narrowed year bounds', () => {
    useSearchStore.setState({
      filters: { categories: [], languages: ['ar'], yearRange: [2000, 2020] },
    })
    expect(buildSearchParams('q', 1)).toEqual(
      expect.objectContaining({ year_from: 2000, year_to: 2020 }),
    )
  })

  it('includes the sort param only when it is not relevance', () => {
    useSearchStore.setState({ sort: 'relevance' })
    expect(buildSearchParams('q', 1).sort).toBeUndefined()

    useSearchStore.setState({ sort: 'title' })
    expect(buildSearchParams('q', 1)).toEqual(expect.objectContaining({ sort: 'title' }))
  })
})
