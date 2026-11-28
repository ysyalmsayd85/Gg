'use client'

import apiClient from './client'
import { readingProgressApi } from './reading-progress'
import { isFeatureEnabled } from '@/lib/feature-flags'
import type { LibraryBook, Collection } from '@/lib/types/library'

export type SavedBookOut = {
  id: string
  title: string
  author: string
  saved_at?: string
  category_name?: string
  cover_url?: string
  progress?: number
  // BP-2: offline/delivery metadata the backend may attach to saved books and
  // recently-viewed entries. Absent on older deployments — IndexedDB remains
  // the source of truth and the download fields are passthrough-only.
  downloaded?: boolean
  file_size_mb?: number
  content_format?: string
  updated_at?: string
}

export type SavedBooksResponse = {
  books: SavedBookOut[]
  total: number
}

export type CollectionsResponse = {
  collections: CollectionOut[]
  total: number
}

/**
 * Wire shape of `GET|POST|PUT /users/me/collections`. The backend sends
 * `book_count` and never sends the cover mosaic or the member list, so every
 * collection is normalised here into the `Collection` contract the UI and the
 * store rely on (`covers: string[]` is indexed with `.slice()` by
 * CollectionCard and spread by the store, and `bookCount` is what
 * `library.books_count` interpolates).
 */
type CollectionOut = {
  id: string
  name: string
  description?: string | null
  book_count?: number
  bookCount?: number
  covers?: string[]
  books?: LibraryBook[]
}

function toCollection(c: CollectionOut): Collection {
  return {
    id: c.id,
    name: c.name,
    description: c.description ?? undefined,
    covers: c.covers ?? [],
    bookCount: typeof c.bookCount === 'number' ? c.bookCount : (c.book_count ?? 0),
    books: c.books ?? [],
  }
}

function toLibraryBook(b: SavedBookOut): LibraryBook {
  return {
    id: b.id,
    title: b.title,
    author: b.author,
    cover: b.cover_url || '/placeholder.svg',
    category: b.category_name,
    addedAt: b.saved_at,
    downloaded: b.downloaded ?? false,
    size: typeof b.file_size_mb === 'number' && b.file_size_mb > 0 ? `${b.file_size_mb} MB` : undefined,
    format: b.content_format,
    updatedAt: b.updated_at,
    progress: b.progress,
  }
}

async function getSavedBooks(): Promise<LibraryBook[]> {
  const response = await apiClient.get<SavedBooksResponse>('/users/me/saved-books')
  const books = response.data.books.map(toLibraryBook)
  if (!books.length || !isFeatureEnabled('READING_PROGRESS_SYNC')) return books

  // T2.2: overlay server-side reading progress onto the saved books so the
  // library "continue" bars reflect reality. Progress lookup is best-effort.
  try {
    const records = await readingProgressApi.getAll()
    const byBookId = new Map(records.map((r) => [r.book_id, r]))
    return books.map((book) => {
      const record = byBookId.get(book.id)
      const percent =
        typeof record?.percent === 'number'
          ? record.percent
          : undefined
      return percent && percent > 0 ? { ...book, progress: percent } : book
    })
  } catch {
    return books
  }
}

async function saveBookApi(bookId: string): Promise<void> {
  await apiClient.post(`/users/me/saved-books/${bookId}`)
}

async function unsaveBookApi(bookId: string): Promise<void> {
  await apiClient.delete(`/users/me/saved-books/${bookId}`)
}

async function getCollectionsApi(): Promise<Collection[]> {
  const response = await apiClient.get<CollectionsResponse>('/users/me/collections')
  return response.data.collections.map(toCollection)
}

async function createCollectionApi(data: { name: string; description?: string }): Promise<Collection> {
  const response = await apiClient.post<CollectionOut>('/users/me/collections', data)
  return toCollection(response.data)
}

async function updateCollectionApi(id: string, data: { name?: string; description?: string }): Promise<void> {
  // The backend answers this PUT with `{"updated": true}` — it does not echo
  // the entity — so nothing is returned to normalise.
  await apiClient.put(`/users/me/collections/${id}`, data)
}

async function deleteCollectionApi(id: string): Promise<void> {
  await apiClient.delete(`/users/me/collections/${id}`)
}

async function addBookToCollectionApi(collectionId: string, bookId: string): Promise<void> {
  await apiClient.post(`/users/me/collections/${collectionId}/books`, { book_id: bookId })
}

async function removeBookFromCollectionApi(collectionId: string, bookId: string): Promise<void> {
  await apiClient.delete(`/users/me/collections/${collectionId}/books/${bookId}`)
}

async function getRecentlyViewedApi(): Promise<LibraryBook[]> {
  const response = await apiClient.get<{ books: SavedBookOut[] }>('/users/me/recently-viewed')
  return response.data.books.map((b) => ({
    id: b.id,
    title: b.title,
    author: b.author,
    cover: b.cover_url || '/placeholder.svg',
    category: b.category_name,
    addedAt: b.saved_at,
    downloaded: b.downloaded ?? false,
    size: typeof b.file_size_mb === 'number' && b.file_size_mb > 0 ? `${b.file_size_mb} MB` : undefined,
    format: b.content_format,
    updatedAt: b.updated_at,
  }))
}

async function addRecentlyViewedApi(bookId: string): Promise<void> {
  await apiClient.post('/users/me/recently-viewed', { book_id: bookId })
}

export const libraryApi = {
  getSavedBooks,
  saveBook: saveBookApi,
  unsaveBook: unsaveBookApi,
  getCollections: getCollectionsApi,
  createCollection: createCollectionApi,
  updateCollection: updateCollectionApi,
  deleteCollection: deleteCollectionApi,
  addBookToCollection: addBookToCollectionApi,
  removeBookFromCollection: removeBookFromCollectionApi,
  getRecentlyViewed: getRecentlyViewedApi,
  addRecentlyViewed: addRecentlyViewedApi,
}
