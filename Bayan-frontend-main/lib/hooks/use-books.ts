'use client'

import { useEffect, useCallback } from 'react'
import { useBookStore } from '@/lib/stores/book-store'
import { useAuthStore } from '@/lib/stores/auth-store'

export function useBooks() {
  const categories = useBookStore((s) => s.categories)
  const trendingBooks = useBookStore((s) => s.trendingBooks)
  const categoriesLoading = useBookStore((s) => s.categoriesLoading)
  const booksLoading = useBookStore((s) => s.booksLoading)
  const error = useBookStore((s) => s.error)
  const fetchCategories = useBookStore((s) => s.fetchCategories)
  const fetchTrendingBooks = useBookStore((s) => s.fetchTrendingBooks)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  const refresh = useCallback(() => {
    fetchCategories()
    fetchTrendingBooks()
  }, [fetchCategories, fetchTrendingBooks])

  useEffect(() => {
    refresh()
  }, [refresh])

  // Both endpoints are tenant- and session-scoped. Mounting this hook usually
  // happens *before* AuthInit has resolved the access token, so the first fetch
  // goes out unauthenticated: the backend answers an anonymous /discover with
  // empty rows and an anonymous /categories with book_count 0, and neither is
  // retried — the landing renders an empty "popular books" shelf and every
  // category tile shows "0 books" for the rest of the visit. Refetch once the
  // session is known to be authenticated so the surface fills in.
  useEffect(() => {
    if (isAuthenticated) refresh()
  }, [isAuthenticated, refresh])

  return {
    categories,
    trendingBooks,
    categoriesLoading,
    booksLoading,
    error,
    refresh,
  }
}
