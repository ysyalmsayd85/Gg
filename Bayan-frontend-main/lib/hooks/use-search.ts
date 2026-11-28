'use client'

import { useCallback, useRef, useEffect } from 'react'
import { useSearchStore } from '@/lib/stores/search-store'
import { useBookStore } from '@/lib/stores/book-store'
import type { SearchParams } from '@/lib/api/books'

export function buildSearchParams(searchQuery: string, pageNum: number): SearchParams {
  const state = useSearchStore.getState()
  const params: SearchParams = {
    q: searchQuery,
    page: pageNum,
    page_size: state.pageSize,
  }
  const currentFilters = state.filters
  if (currentFilters.categories.length === 1) {
    params.category_id = Number(currentFilters.categories[0])
  } else if (currentFilters.categories.length > 1) {
    // [BE] The documented /books/search contract accepts a SINGLE category_id
    // (integer). Multi-select is not representable there; we keep sending
    // comma-separated values as a deliberate frontend divergence (per 2.9
    // decision) rather than silently dropping filters.
    params.category_id = currentFilters.categories.join(',')
  }
  const hasLanguageFilter =
    currentFilters.languages.length > 0 &&
    !(currentFilters.languages.length === 1 && currentFilters.languages[0] === 'ar')
  if (hasLanguageFilter) {
    // [BE] Same as category_id: the contract accepts a single language string;
    // comma-separated multi-value is kept as a deliberate divergence (2.9).
    params.language = currentFilters.languages.join(',')
  }
  if (currentFilters.yearRange[0] > 1900) {
    params.year_from = currentFilters.yearRange[0]
  }
  if (currentFilters.yearRange[1] < new Date().getFullYear()) {
    params.year_to = currentFilters.yearRange[1]
  }
  if (state.sort && state.sort !== 'relevance') {
    params.sort = state.sort
  }
  return params
}

export function useSearch() {
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const query = useSearchStore((s) => s.query)
  const results = useSearchStore((s) => s.results)
  const page = useSearchStore((s) => s.page)
  const pageSize = useSearchStore((s) => s.pageSize)
  const totalResults = useSearchStore((s) => s.totalResults)
  const hasNext = useSearchStore((s) => s.hasNext)
  const isLoading = useSearchStore((s) => s.isLoading)
  const recentSearches = useSearchStore((s) => s.recentSearches)

  const performSearch = useCallback(
    async (searchQuery: string, pageNum: number = 1) => {
      if (!searchQuery.trim()) {
        useSearchStore.getState().setResults([], 0, false)
        return
      }

      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      useSearchStore.getState().setLoading(true)
      try {
        const data = await useBookStore
          .getState()
          .searchBooks(buildSearchParams(searchQuery, pageNum))
        if (!controller.signal.aborted) {
          const store = useSearchStore.getState()
          store.setResults(data.results, data.total, data.has_next)
          if (data.total === 0) {
            // searchBooks swallows request failures and returns an empty page;
            // propagate the recorded failure so the UI can offer a retry.
            const bookError = useBookStore.getState().error
            if (bookError) store.setError(bookError)
          }
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          useSearchStore.getState().setResults([], 0, false)
          useSearchStore
            .getState()
            .setError(err instanceof Error ? err.message : 'search_failed')
        }
      } finally {
        if (!controller.signal.aborted) {
          useSearchStore.getState().setLoading(false)
        }
      }
    },
    [],
  )

  const debouncedSearch = useCallback(
    (value: string) => {
      useSearchStore.getState().setQuery(value)
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        performSearch(value)
      }, 300)
    },
    [performSearch],
  )

  const submitSearch = useCallback(
    (searchQuery: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      useSearchStore.getState().setQuery(searchQuery)
      useSearchStore.getState().addRecentSearch(searchQuery)
      performSearch(searchQuery)
    },
    [performSearch],
  )

  const loadMore = useCallback(async () => {
    const state = useSearchStore.getState()
    if (!state.hasNext || state.isLoading || !state.query.trim()) return
    const next = state.page + 1
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    state.setPage(next)
    state.setLoading(true)
    try {
      const data = await useBookStore
        .getState()
        .searchBooks(buildSearchParams(state.query, next))
      if (!controller.signal.aborted) {
        const store = useSearchStore.getState()
        store.appendResults(data.results, data.total, data.has_next)
        if (data.total === 0) {
          const bookError = useBookStore.getState().error
          if (bookError) store.setError(bookError)
        }
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        const store = useSearchStore.getState()
        store.setPage(Math.max(1, next - 1))
        store.setError(err instanceof Error ? err.message : 'load_more_failed')
      }
    } finally {
      if (!controller.signal.aborted) {
        useSearchStore.getState().setLoading(false)
      }
    }
  }, [])

  const clearSearch = useCallback(() => {
    useSearchStore.getState().setQuery('')
    useSearchStore.getState().setResults([], 0, false)
    useSearchStore.getState().setPage(1)
  }, [])

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      abortRef.current?.abort()
    }
  }, [])

  const error = useSearchStore((s) => s.error)

  const suggestions = recentSearches
    .filter((s) => query.trim() && s.toLowerCase().includes(query.trim().toLowerCase()) && s !== query)
    .slice(0, 5)
    .map((s, i) => ({ id: `recent-${i}`, label: s, type: 'book' as const }))

  const retrySearch = useCallback(() => {
    const currentQuery = useSearchStore.getState().query
    if (currentQuery.trim()) {
      performSearch(currentQuery, 1)
    }
  }, [performSearch])

  return {
    query,
    results,
    page,
    pageSize,
    totalResults,
    hasNext,
    isLoading,
    error,
    recentSearches,
    suggestions,
    setQuery: debouncedSearch,
    submitSearch,
    loadMore,
    clearSearch,
    retrySearch,
    addRecentSearch: (q: string) => useSearchStore.getState().addRecentSearch(q),
  }
}
