import { describe, it, expect, beforeEach } from 'vitest'
import {
  getAllSavedBooks, saveBook, unsaveBook,
  getAllCollections, saveCollection, deleteCollection,
  getCollectionBooks, addBookToCollection, removeBookFromCollection,
  getRecentBooks, addRecentBook,
  getDownloadedBooks, markDownloaded, removeDownloaded,
  clearAllLibraryData,
  getAllPendingProgress, stagePendingProgress, removePendingProgress, clearAllPendingProgress,
} from '@/lib/db/indexed-db'
import type { LibraryBook, Collection } from '@/components/library/types'

const book = (id: string, overrides: Partial<LibraryBook> = {}): LibraryBook => ({
  id, title: `Book ${id}`, author: 'Author', cover: '',
  progress: 0, addedAt: new Date().toISOString(), ...overrides,
})

const collection = (id: string): Collection => ({
  id, name: `Col ${id}`, bookCount: 0, covers: [],
})

describe('indexed-db', () => {
  beforeEach(async () => {
    await clearAllLibraryData()
    await clearAllPendingProgress()
  })

  it('saveBook and getAllSavedBooks roundtrip', async () => {
    await saveBook(book('b1'))
    await saveBook(book('b2'))
    const books = await getAllSavedBooks()
    expect(books).toHaveLength(2)
    expect(books.find(b => b.id === 'b1')?.title).toBe('Book b1')
  })

  it('unsaveBook removes a saved book', async () => {
    await saveBook(book('b1'))
    await unsaveBook('b1')
    const books = await getAllSavedBooks()
    expect(books).toHaveLength(0)
  })

  it('saveCollection and getAllCollections roundtrip', async () => {
    await saveCollection(collection('c1'))
    await saveCollection(collection('c2'))
    const cols = await getAllCollections()
    expect(cols).toHaveLength(2)
  })

  it('deleteCollection deletes a collection and its books', async () => {
    await saveCollection(collection('c1'))
    await addBookToCollection('c1', 'b1')
    await deleteCollection('c1')
    const cols = await getAllCollections()
    expect(cols).toHaveLength(0)
    const books = await getCollectionBooks('c1')
    expect(books).toHaveLength(0)
  })

  it('addBookToCollection and getCollectionBooks work', async () => {
    await saveBook(book('b1'))
    await addBookToCollection('c1', 'b1')
    const books = await getCollectionBooks('c1')
    expect(books).toHaveLength(1)
    expect(books[0].id).toBe('b1')
  })

  it('removeBookFromCollection removes a book', async () => {
    await saveBook(book('b1'))
    await addBookToCollection('c1', 'b1')
    await removeBookFromCollection('c1', 'b1')
    const books = await getCollectionBooks('c1')
    expect(books).toHaveLength(0)
  })

  it('addRecentBook and getRecentBooks roundtrip', async () => {
    await addRecentBook(book('b1'))
    await addRecentBook(book('b2'))
    const books = await getRecentBooks()
    expect(books).toHaveLength(2)
    expect(books.find(b => b.id === 'b1')?.title).toBe('Book b1')
  })

  it('getRecentBooks respects limit', async () => {
    for (let i = 0; i < 5; i++) await addRecentBook(book(`b${i}`, { addedAt: `2025-01-0${i + 1}T00:00:00Z` }))
    const books = await getRecentBooks(3)
    expect(books).toHaveLength(3)
  })

  it('markDownloaded and getDownloadedBooks roundtrip', async () => {
    await markDownloaded(book('b1'))
    const books = await getDownloadedBooks()
    expect(books).toHaveLength(1)
    expect(books[0].id).toBe('b1')
  })

  it('removeDownloaded removes a downloaded book', async () => {
    await markDownloaded(book('b1'))
    await removeDownloaded('b1')
    const books = await getDownloadedBooks()
    expect(books).toHaveLength(0)
  })

  it('clearAllLibraryData empties all stores', async () => {
    await saveBook(book('b1'))
    await saveCollection(collection('c1'))
    await addRecentBook(book('r1'))
    await markDownloaded(book('d1'))
    await clearAllLibraryData()
    expect(await getAllSavedBooks()).toHaveLength(0)
    expect(await getAllCollections()).toHaveLength(0)
    expect(await getRecentBooks()).toHaveLength(0)
    expect(await getDownloadedBooks()).toHaveLength(0)
  })

  it('getCollectionBooks returns empty for unknown collection', async () => {
    const books = await getCollectionBooks('nonexistent')
    expect(books).toHaveLength(0)
  })

  it('getRecentBooks returns empty when no books', async () => {
    expect(await getRecentBooks()).toHaveLength(0)
  })

  it('handles concurrent operations', async () => {
    await Promise.all([saveBook(book('b1')), saveBook(book('b2')), saveBook(book('b3'))])
    const books = await getAllSavedBooks()
    expect(books).toHaveLength(3)
  })

  // Stage 5.5: service-worker sync queue
  it('stagePendingProgress and getAllPendingProgress roundtrip', async () => {
    await stagePendingProgress({ id: 'b1', page: 6, total_pages: 10, percent: 60, updated_at: '2026-01-01T00:00:00Z' })
    await stagePendingProgress({ id: 'b2', page: 2, total_pages: 10, percent: 20, updated_at: '2026-01-01T00:00:00Z' })
    const records = await getAllPendingProgress()
    expect(records).toHaveLength(2)
    expect(records.find((r) => r.id === 'b1')?.page).toBe(6)
  })

  it('re-staging the same book keeps a single record', async () => {
    await stagePendingProgress({ id: 'b1', page: 5, updated_at: '2026-01-01T00:00:00Z' })
    await stagePendingProgress({ id: 'b1', page: 7, updated_at: '2026-01-01T00:00:00Z' })
    const records = await getAllPendingProgress()
    expect(records).toHaveLength(1)
    expect(records[0].page).toBe(7)
  })

  it('removePendingProgress removes a single record', async () => {
    await stagePendingProgress({ id: 'b1', page: 6, updated_at: '2026-01-01T00:00:00Z' })
    await stagePendingProgress({ id: 'b2', page: 2, updated_at: '2026-01-01T00:00:00Z' })
    await removePendingProgress('b1')
    const records = await getAllPendingProgress()
    expect(records.map((r) => r.id)).toEqual(['b2'])
  })

  it('clearAllPendingProgress empties the queue', async () => {
    await stagePendingProgress({ id: 'b1', page: 6, updated_at: '2026-01-01T00:00:00Z' })
    await clearAllPendingProgress()
    expect(await getAllPendingProgress()).toHaveLength(0)
  })

  it('clearAllLibraryData preserves the pending progress queue', async () => {
    await saveBook(book('b1'))
    await stagePendingProgress({ id: 'b1', page: 6, updated_at: '2026-01-01T00:00:00Z' })
    await clearAllLibraryData()
    expect(await getAllSavedBooks()).toHaveLength(0)
    const records = await getAllPendingProgress()
    expect(records).toHaveLength(1)
    expect(records[0].id).toBe('b1')
  })
})
