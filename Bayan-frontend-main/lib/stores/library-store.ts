'use client'

import { create } from 'zustand'
import type { LibraryBook, Collection, LibraryTabId, LibraryView, LibrarySort } from '@/components/library/types'

// T3.3: the "history" tab duplicated "recent" — Recent now reads the real
// IndexedDB recentBooks (viewed books), so History was dropped.
// Ids only — labels are resolved from the locale in LibraryTabs. These used to
// carry hardcoded Arabic strings, which every non-Arabic visitor saw verbatim.
export const TABS = [
  { id: 'saved' as LibraryTabId },
  { id: 'downloaded' as LibraryTabId },
  { id: 'recent' as LibraryTabId },
]

export interface LibraryStore {
  books: LibraryBook[]
  collections: Collection[]
  activeTab: LibraryTabId
  view: LibraryView
  sort: LibrarySort
  search: string
  loading: boolean
  initialized: boolean

  setBooks: (books: LibraryBook[]) => void
  setCollections: (collections: Collection[]) => void
  setActiveTab: (tab: LibraryTabId) => void
  setView: (view: LibraryView) => void
  setSort: (sort: LibrarySort) => void
  setSearch: (search: string) => void
  setLoading: (loading: boolean) => void
  setInitialized: (v: boolean) => void

  addBook: (book: LibraryBook) => void
  removeBook: (bookId: string) => void
  updateBook: (bookId: string, updates: Partial<LibraryBook>) => void

  addCollection: (collection: Collection) => void
  updateCollection: (id: string, updates: Partial<Collection>) => void
  removeCollection: (id: string) => void

  addToCollection: (collectionId: string, book: LibraryBook) => void
  removeFromCollection: (collectionId: string, bookId: string) => void

  tabs: { id: LibraryTabId }[]
}

export const useLibraryStore = create<LibraryStore>((set) => ({
  books: [],
  collections: [],
  activeTab: 'saved',
  view: 'grid',
  sort: 'recent',
  search: '',
  loading: true,
  initialized: false,
  tabs: TABS,

  setBooks: (books) => set({ books }),
  setCollections: (collections) => set({ collections }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setView: (view) => set({ view }),
  setSort: (sort) => set({ sort }),
  setSearch: (search) => set({ search }),
  setLoading: (loading) => set({ loading }),
  setInitialized: (v) => set({ initialized: v }),

  addBook: (book) =>
    set((s) => ({ books: s.books.some((b) => b.id === book.id) ? s.books : [book, ...s.books] })),

  removeBook: (bookId) =>
    set((s) => ({ books: s.books.filter((b) => b.id !== bookId) })),

  updateBook: (bookId, updates) =>
    set((s) => ({
      books: s.books.map((b) => (b.id === bookId ? { ...b, ...updates } : b)),
    })),

  addCollection: (collection) =>
    set((s) => ({ collections: [...s.collections, collection] })),

  updateCollection: (id, updates) =>
    set((s) => ({
      collections: s.collections.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    })),

  removeCollection: (id) =>
    set((s) => ({ collections: s.collections.filter((c) => c.id !== id) })),

  addToCollection: (collectionId, book) =>
    set((s) => ({
      collections: s.collections.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              bookCount: c.bookCount + 1,
              covers: [book.cover, ...c.covers].slice(0, 4),
              books: [...(c.books || []), book],
            }
          : c,
      ),
    })),

  removeFromCollection: (collectionId, bookId) =>
    set((s) => ({
      collections: s.collections.map((c) => {
        if (c.id !== collectionId) return c
        const books = c.books || []
        const removedBook = books.find((b) => b.id === bookId)
        const covers = [...c.covers]
        if (removedBook) {
          const coverIndex = covers.indexOf(removedBook.cover)
          if (coverIndex >= 0) covers.splice(coverIndex, 1)
        }
        return {
          ...c,
          bookCount: Math.max(0, c.bookCount - 1),
          books: books.filter((b) => b.id !== bookId),
          covers,
        }
      }),
    })),
}))
