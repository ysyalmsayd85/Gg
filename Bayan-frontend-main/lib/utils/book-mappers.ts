'use client'

import { useLibraryStore } from '@/lib/stores/library-store'
import { getCategoryColors } from '@/lib/data/category-colors'
import type { BookOut } from '@/lib/types/api'
import type { Book } from '@/lib/types/explore'

export function isBookSaved(id: string): boolean {
  return useLibraryStore.getState().books.some((b) => b.id === id)
}

// M-30: `saved` is derived from the library store (single source of truth for
// saved books) instead of being hardcoded to `false`, so search/browse cards
// show the bookmark toggle in the correct state for already-saved books.
export function bookOutToBook(book: BookOut, saved: boolean = isBookSaved(String(book.id))): Book {
  const colors = getCategoryColors(book.category_name || '')
  return {
    id: String(book.id),
    title: book.title,
    author: book.author,
    category: book.category_name || '',
    categoryColor: colors.fg,
    cover: book.cover_url || '/placeholder.svg',
    rating: book.rating ?? 0,
    year: book.pub_year,
    saved,
    license: book.license,
    provenance: book.provenance,
  }
}