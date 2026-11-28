'use client'

import { create } from 'zustand'
import { booksApi, type SearchParams } from '@/lib/api/books'
import { discoverApi } from '@/lib/api/discover'
import { getCategoryColors } from '@/lib/data/category-colors'
import { loadDev } from '@/lib/utils/load-dev'
const bookFixtures = loadDev<typeof import('@/lib/dev-fixtures/books')>('books')
import type { BookOut, CategoryOut } from '@/lib/types/api'
import type { Book, Category } from '@/lib/types/explore'

interface BookState {
  categories: Category[]
  trendingBooks: Book[]
  searchResults: BookOut[]
  categoriesLoading: boolean
  booksLoading: boolean
  error: string | null

  fetchCategories: () => Promise<void>
  fetchTrendingBooks: () => Promise<void>
  searchBooks: (params: SearchParams) => Promise<{ results: BookOut[]; total: number; has_next: boolean }>
  clearSearch: () => void
}

export const useBookStore = create<BookState>((set) => ({
  categories: [],
  trendingBooks: [],
  searchResults: [],
  categoriesLoading: false,
  booksLoading: false,
  error: null,

  fetchCategories: async () => {
    set({ categoriesLoading: true, error: null })
    try {
      const response = await booksApi.getCategories()
      const cats: Category[] = response.data.map((c: CategoryOut) => {
        const colors = getCategoryColors(c.name)
        return {
          id: String(c.id),
          name: c.name,
          icon: colors.icon,
          bookCount: c.book_count ?? 0,
          bg: colors.bg,
          fg: colors.fg,
          gradientFrom: colors.gradientFrom,
          gradientTo: colors.gradientTo,
        }
      })
      set({ categories: cats })
    } catch {
      const fallback: Category[] = (bookFixtures ? bookFixtures.categories : []).map((name: string, i: number) => {
        const colors = getCategoryColors(name)
        return {
          id: String(i),
          name,
          icon: colors.icon,
          bookCount: 0,
          bg: colors.bg,
          fg: colors.fg,
          gradientFrom: colors.gradientFrom,
          gradientTo: colors.gradientTo,
        }
      })
      set({ categories: fallback, error: 'book.load_categories_error' })
    } finally {
      set({ categoriesLoading: false })
    }
  },

  fetchTrendingBooks: async () => {
    set({ booksLoading: true, error: null })
    try {
      const data = await discoverApi.getAll()
      const books: Book[] = (data.trending ?? []).map((b) => {
        const colors = getCategoryColors(b.genre)
        return {
          id: b.id,
          title: b.title,
          author: b.author,
          category: b.genre,
          categoryColor: colors.fg,
          cover: b.cover || '/placeholder.svg',
          rating: b.rating ?? 0,
          year: 0,
          saved: false,
        }
      })
      set({ trendingBooks: books })
    } catch {
      const fallback: Book[] = (bookFixtures ? bookFixtures.books : []).map((b: { id: string; title: string; author: string; category: string; color: string; rating: number; year: number }) => ({
        id: b.id,
        title: b.title,
        author: b.author,
        category: b.category,
        categoryColor: b.color,
        cover: '/placeholder.svg',
        rating: b.rating,
        year: b.year,
        saved: false,
      }))
      set({ trendingBooks: fallback, error: 'book.load_trending_error' })
    } finally {
      set({ booksLoading: false })
    }
  },

  searchBooks: async (params) => {
    set({ booksLoading: true, error: null })
    try {
      const response = await booksApi.search(params)
      const data = response.data
      set({ searchResults: data.results })
      return data
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'book.search_failed' })
      return { results: [], total: 0, has_next: false }
    } finally {
      set({ booksLoading: false })
    }
  },

  clearSearch: () => set({ searchResults: [] }),
}))
