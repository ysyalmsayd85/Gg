import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useSearchStore } from '@/lib/stores/search-store'

const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value }),
    removeItem: vi.fn((key: string) => { delete store[key] }),
    clear: vi.fn(() => { store = {} }),
  }
})()

Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock })

describe('search-store', () => {
  beforeEach(() => {
    localStorageMock.clear()
    vi.clearAllMocks()
    useSearchStore.setState({
      query: '',
      results: [],
      filters: { categories: [], languages: ['ar'], yearRange: [1900, 2026] },
      page: 1,
      pageSize: 25,
      totalResults: 0,
      hasNext: false,
      isLoading: false,
      recentSearches: [],
    })
  })

  it('setQuery updates query and resets page to 1', () => {
    useSearchStore.getState().setQuery('test')

    const state = useSearchStore.getState()
    expect(state.query).toBe('test')
    expect(state.page).toBe(1)
  })

  it('setResults updates results state', () => {
    const books = [{ id: 1, title: 'Book A', author: 'Author', description: '', tags: [], pub_year: 2024, category_id: 1, file_url: '', file_size_mb: 0, views: 0, downloads: 0, tenant_id: 't1' }]
    useSearchStore.getState().setResults(books, 1, false)

    const state = useSearchStore.getState()
    expect(state.results).toHaveLength(1)
    expect(state.totalResults).toBe(1)
    expect(state.hasNext).toBe(false)
  })

  it('appendResults merges the next page and deduplicates by id', () => {
    const page1 = [
      { id: 1, title: 'A' },
      { id: 2, title: 'B' },
    ] as any[]
    const page2 = [
      { id: 2, title: 'B' },
      { id: 3, title: 'C' },
    ] as any[]

    useSearchStore.getState().setResults(page1, 3, true)
    useSearchStore.getState().appendResults(page2, 3, false)

    const state = useSearchStore.getState()
    expect(state.results.map((r) => r.id)).toEqual([1, 2, 3])
    expect(state.totalResults).toBe(3)
    expect(state.hasNext).toBe(false)
  })

  it('setFilters merges partial filters and resets page', () => {
    useSearchStore.getState().setFilters({ languages: ['en'] })

    const state = useSearchStore.getState()
    expect(state.filters.languages).toEqual(['en'])
    expect(state.filters.categories).toEqual([])
    expect(state.page).toBe(1)
  })

  it('resetFilters restores defaults and resets page', () => {
    useSearchStore.getState().setFilters({ languages: ['en'] })
    useSearchStore.getState().resetFilters()

    const state = useSearchStore.getState()
    expect(state.filters.languages).toEqual(['ar'])
    expect(state.page).toBe(1)
  })

  it('addRecentSearch prepends and deduplicates', () => {
    useSearchStore.getState().addRecentSearch('first')
    useSearchStore.getState().addRecentSearch('second')
    useSearchStore.getState().addRecentSearch('first')

    const searches = useSearchStore.getState().recentSearches
    expect(searches).toEqual(['first', 'second'])
  })

  it('clearRecentSearches empties array', () => {
    useSearchStore.getState().addRecentSearch('test')
    expect(useSearchStore.getState().recentSearches).toHaveLength(1)

    useSearchStore.getState().clearRecentSearches()
    expect(useSearchStore.getState().recentSearches).toHaveLength(0)
  })

  it('setPage updates page', () => {
    useSearchStore.getState().setPage(3)
    expect(useSearchStore.getState().page).toBe(3)
  })

  it('setLoading updates isLoading', () => {
    useSearchStore.getState().setLoading(true)
    expect(useSearchStore.getState().isLoading).toBe(true)
  })

  it('setSort updates sort and resets page to 1', () => {
    useSearchStore.getState().setPage(4)
    useSearchStore.getState().setSort('title')

    const state = useSearchStore.getState()
    expect(state.sort).toBe('title')
    expect(state.page).toBe(1)
  })

  it('setError stores and clears the failure state', () => {
    useSearchStore.getState().setError('boom')
    expect(useSearchStore.getState().error).toBe('boom')

    useSearchStore.getState().setError(null)
    expect(useSearchStore.getState().error).toBeNull()
  })

  it('setResults clears a previous error', () => {
    useSearchStore.getState().setError('boom')
    useSearchStore.getState().setResults([], 0, false)

    expect(useSearchStore.getState().error).toBeNull()
  })
})
