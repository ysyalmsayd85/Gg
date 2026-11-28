'use client'

import { create } from 'zustand'
import type { BookOut } from '@/lib/types/api'
import { EXPLORE_SORT_DEFAULT } from '@/lib/utils/explore-url'

const RECENT_SEARCHES_KEY = 'bayan_recent_searches'
const MAX_RECENT = 10

function loadRecentSearches(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY)
    return stored ? (JSON.parse(stored) as string[]) : []
  } catch {
    return []
  }
}

function saveRecentSearches(searches: string[]) {
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(searches))
  } catch {
    // storage unavailable
  }
}

interface SearchFilters {
  categories: string[]
  languages: string[]
  yearRange: [number, number]
}

interface SearchState {
  query: string
  results: BookOut[]
  filters: SearchFilters
  sort: string
  page: number
  pageSize: number
  totalResults: number
  hasNext: boolean
  isLoading: boolean
  error: string | null
  recentSearches: string[]

  setQuery: (query: string) => void
  setResults: (results: BookOut[], total: number, hasNext: boolean) => void
  appendResults: (results: BookOut[], total: number, hasNext: boolean) => void
  setFilters: (filters: Partial<SearchFilters>) => void
  resetFilters: () => void
  setSort: (sort: string) => void
  setPage: (page: number) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  addRecentSearch: (term: string) => void
  clearRecentSearches: () => void
}

const defaultFilters: SearchFilters = {
  categories: [],
  languages: ['ar'],
  yearRange: [1900, new Date().getFullYear()],
}

export const useSearchStore = create<SearchState>((set) => ({
  query: '',
  results: [],
  filters: defaultFilters,
  sort: EXPLORE_SORT_DEFAULT,
  page: 1,
  pageSize: 25,
  totalResults: 0,
  hasNext: false,
  isLoading: false,
  error: null,
  recentSearches: loadRecentSearches(),

  setQuery: (query) => set({ query, page: 1 }),

  setResults: (results, total, hasNext) =>
    set({ results, totalResults: total, hasNext, error: null }),

  appendResults: (results, total, hasNext) =>
    set((s) => {
      const seen = new Set(s.results.map((r) => r.id))
      const merged = [...s.results, ...results.filter((r) => !seen.has(r.id))]
      return { results: merged, totalResults: total, hasNext }
    }),

  setFilters: (filters) =>
    set((s) => ({ filters: { ...s.filters, ...filters }, page: 1 })),

  resetFilters: () => set({ filters: defaultFilters, page: 1 }),

  setSort: (sort) => set({ sort, page: 1 }),

  setPage: (page) => set({ page }),

  setLoading: (isLoading) => set({ isLoading }),

  setError: (error) => set({ error }),

  addRecentSearch: (term) =>
    set((s) => {
      const updated = [term, ...s.recentSearches.filter((t) => t !== term)].slice(
        0,
        MAX_RECENT,
      )
      saveRecentSearches(updated)
      return { recentSearches: updated }
    }),

  clearRecentSearches: () => {
    saveRecentSearches([])
    set({ recentSearches: [] })
  },
}))
