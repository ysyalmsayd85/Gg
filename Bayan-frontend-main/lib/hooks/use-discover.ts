'use client'

import { useEffect } from 'react'
import { useDiscoverStore } from '@/lib/stores/discover-store'
import { useAuthStore } from '@/lib/stores/auth-store'
import { API_BASE_URL } from '@/lib/api/constants'

// FP-2.1 (P0): book metadata is cached under the ABSOLUTE request URL so the
// cross-origin offline surfaces can serve it. The SW builds the key from the
// client's API base (the same URL GET /api/v1/books/{id} actually hits) —
// see public/sw.js cacheBookRecord().
function cacheBooksForSw(books: Array<{ id?: string | number; title?: string; author?: string; cover?: string }>) {
  if (typeof window === 'undefined') return
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return
  const items = books.filter((b): b is { id: string | number; title: string; author: string; cover: string } =>
    !!(b?.id && b.title),
  ).map((b) => ({ id: String(b.id), title: b.title, author: b.author || '', cover: b.cover || '' }))
  if (items.length === 0) return
  navigator.serviceWorker.controller.postMessage({
    type: 'CACHE_BOOKS',
    baseUrl: API_BASE_URL,
    books: items,
  })
}

function collectBooks(data: Record<string, unknown>) {
  const books: Array<{ id?: string | number; title?: string; author?: string; cover?: string }> = []
  const add = (arr: unknown) => {
    if (Array.isArray(arr)) arr.forEach((b) => { if (b && typeof b === 'object') books.push(b as typeof books[0]) })
  }
  add((data.trendingRow as { books?: unknown })?.books)
  add((data.newArrivalsRow as { books?: unknown })?.books)
  add((data.personalizedRow as { books?: unknown })?.books)
  if (data.genres && typeof data.genres === 'object') {
    Object.values(data.genres as Record<string, { books?: unknown }>).forEach((g) => add(g.books))
  }
  return books
}

export function useDiscover() {
  const trendingRow = useDiscoverStore((s) => s.trendingRow)
  const newArrivalsRow = useDiscoverStore((s) => s.newArrivalsRow)
  const personalizedRow = useDiscoverStore((s) => s.personalizedRow)
  const genres = useDiscoverStore((s) => s.genres)
  const authors = useDiscoverStore((s) => s.authors)
  const seasonalSection = useDiscoverStore((s) => s.seasonalSection)
  const loading = useDiscoverStore((s) => s.loading)
  const error = useDiscoverStore((s) => s.error)
  const fetchAll = useDiscoverStore((s) => s.fetchAll)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  // GET /discover is session-scoped. Mounting this hook usually happens
  // *before* AuthInit has resolved the access token, so that first fetchAll()
  // goes out unauthenticated: the backend answers with empty trending /
  // new-arrivals / personalized rows and no genres, and the store is never
  // retried — /discover renders every section heading with zero book cards for
  // the rest of the visit. Refetch once the session is known to be
  // authenticated, mirroring the fix in use-books.ts.
  useEffect(() => {
    if (isAuthenticated) fetchAll()
  }, [isAuthenticated, fetchAll])

  useEffect(() => {
    if (trendingRow || newArrivalsRow || personalizedRow) {
      cacheBooksForSw(collectBooks({ trendingRow, newArrivalsRow, personalizedRow, genres } as Record<string, unknown>))
    }
  }, [trendingRow, newArrivalsRow, personalizedRow, genres])

  return {
    trendingRow,
    newArrivalsRow,
    personalizedRow,
    genres,
    authors,
    seasonalSection,
    loading,
    error,
  }
}
