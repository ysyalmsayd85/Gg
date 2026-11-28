'use client'

import type { LibraryBook, Collection } from '@/components/library/types'

const DB_NAME = 'bayan-library'
const DB_VERSION = 3

// Keep in sync with `SW_DB_VERSION` in public/sw.js — both the page and the
// service worker open this same DB, so the version and the store list must
// match or one side will re-run the upgrade handler.
type StoreName =
  | 'savedBooks'
  | 'collections'
  | 'collectionBooks'
  | 'recentBooks'
  | 'downloadedBooks'
  | 'downloadedContent'
  | 'categoryColors'
  | 'pendingProgress'

const STORES: StoreName[] = [
  'savedBooks',
  'collections',
  'collectionBooks',
  'recentBooks',
  'downloadedBooks',
  'downloadedContent',
  'categoryColors',
  'pendingProgress',
]

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      for (const store of STORES) {
        if (!db.objectStoreNames.contains(store)) {
          const os = db.createObjectStore(store, { keyPath: 'id' })
          if (store === 'collectionBooks') {
            os.createIndex('collectionId', 'collectionId', { unique: false })
          }
        }
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function getStore(db: IDBDatabase, name: StoreName, mode: IDBTransactionMode = 'readonly') {
  const tx = db.transaction(name, mode)
  return tx.objectStore(name)
}

async function getAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const request = getStore(db, store).getAll()
    request.onsuccess = () => { db.close(); resolve(request.result as T[]) }
    request.onerror = () => { db.close(); reject(request.error) }
  })
}

async function getById<T>(store: StoreName, id: string): Promise<T | null> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const request = getStore(db, store).get(id)
    request.onsuccess = () => { db.close(); resolve(request.result as T ?? null) }
    request.onerror = () => { db.close(); reject(request.error) }
  })
}

async function put<T extends { id: string }>(store: StoreName, value: T): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const request = getStore(db, store, 'readwrite').put(value)
    request.onsuccess = () => { db.close(); resolve() }
    request.onerror = () => { db.close(); reject(request.error) }
  })
}

async function del(store: StoreName, id: string): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const request = getStore(db, store, 'readwrite').delete(id)
    request.onsuccess = () => { db.close(); resolve() }
    request.onerror = () => { db.close(); reject(request.error) }
  })
}

async function clearStore(store: StoreName): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const request = getStore(db, store, 'readwrite').clear()
    request.onsuccess = () => { db.close(); resolve() }
    request.onerror = () => { db.close(); reject(request.error) }
  })
}

// Saved books
export async function getAllSavedBooks(): Promise<LibraryBook[]> {
  return getAll<LibraryBook>('savedBooks')
}

export async function saveBook(book: LibraryBook): Promise<void> {
  return put('savedBooks', { ...book, addedAt: book.addedAt || new Date().toISOString() })
}

export async function unsaveBook(bookId: string): Promise<void> {
  return del('savedBooks', bookId)
}

// Collections
export async function getAllCollections(): Promise<Collection[]> {
  return getAll<Collection>('collections')
}

export async function saveCollection(collection: Collection): Promise<void> {
  return put('collections', collection)
}

export async function deleteCollection(id: string): Promise<void> {
  await del('collections', id)
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const index = db.transaction('collectionBooks', 'readwrite').objectStore('collectionBooks').index('collectionId')
    const request = index.openCursor(IDBKeyRange.only(id))
    request.onsuccess = () => {
      const cursor = request.result
      if (cursor) {
        cursor.delete()
        cursor.continue()
      } else {
        db.close()
        resolve()
      }
    }
    request.onerror = () => { db.close(); reject(request.error) }
  })
}

// Collection books
export type CollectionBookEntry = {
  id: string
  collectionId: string
  bookId: string
  addedAt: string
}

export async function getCollectionBooks(collectionId: string): Promise<LibraryBook[]> {
  const db = await openDB()
  const saved = await getAllSavedBooks()
  return new Promise((resolve, reject) => {
    const index = db.transaction('collectionBooks').objectStore('collectionBooks').index('collectionId')
    const request = index.getAll(IDBKeyRange.only(collectionId))
    request.onsuccess = () => {
      const entries = request.result as CollectionBookEntry[]
      const bookIds = new Set(entries.map(e => e.bookId))
      db.close()
      resolve(saved.filter(b => bookIds.has(b.id)))
    }
    request.onerror = () => { db.close(); reject(request.error) }
  })
}

export async function addBookToCollection(collectionId: string, bookId: string): Promise<void> {
  const entry: CollectionBookEntry = {
    id: `${collectionId}_${bookId}`,
    collectionId,
    bookId,
    addedAt: new Date().toISOString(),
  }
  return put('collectionBooks', entry)
}

export async function removeBookFromCollection(collectionId: string, bookId: string): Promise<void> {
  return del('collectionBooks', `${collectionId}_${bookId}`)
}

// Recently viewed
export async function getRecentBooks(limit = 30): Promise<LibraryBook[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const request = getStore(db, 'recentBooks').getAll()
    request.onsuccess = () => {
      const books = (request.result as LibraryBook[]).sort((a, b) => {
        const aTime = new Date(a.addedAt || 0).getTime()
        const bTime = new Date(b.addedAt || 0).getTime()
        return bTime - aTime
      })
      db.close()
      resolve(books.slice(0, limit))
    }
    request.onerror = () => { db.close(); reject(request.error) }
  })
}

export async function addRecentBook(book: LibraryBook): Promise<void> {
  return put('recentBooks', { ...book, addedAt: new Date().toISOString() } as LibraryBook & { id: string })
}

// Downloaded books
export async function getDownloadedBooks(): Promise<LibraryBook[]> {
  return getAll<LibraryBook>('downloadedBooks')
}

export async function markDownloaded(book: LibraryBook): Promise<void> {
  return put('downloadedBooks', { ...book, downloaded: true })
}

export async function removeDownloaded(bookId: string): Promise<void> {
  return del('downloadedBooks', bookId)
}

// Downloaded book content (for offline reading)
export type DownloadedBookContent = {
  id: string
  title: string
  author: string
  cover: string
  paragraphs: string[]
  pages?: number[]
  chapters?: { title: string; start_index: number }[]
  downloadedAt?: string
}

export async function saveDownloadedContent(content: DownloadedBookContent): Promise<void> {
  return put('downloadedContent', { ...content, downloadedAt: new Date().toISOString() })
}

export async function getDownloadedContent(bookId: string): Promise<DownloadedBookContent | null> {
  return getById<DownloadedBookContent>('downloadedContent', bookId)
}

export async function removeDownloadedContent(bookId: string): Promise<void> {
  return del('downloadedContent', bookId)
}

export async function getAllDownloadedContent(): Promise<DownloadedBookContent[]> {
  return getAll<DownloadedBookContent>('downloadedContent')
}

// FP-2.2: wipe every offline download (metadata + content) in one call. Used by
// the library's "remove all offline content" action.
export async function clearDownloads(): Promise<void> {
  await clearStore('downloadedBooks')
  await clearStore('downloadedContent')
}

// Category colors cache (for offline use)
export type CachedCategoryColors = {
  id: string
  data: Record<string, { icon: string; bg: string; fg: string; gradientFrom: string; gradientTo: string }>
  updatedAt: string
}

export async function getCachedCategoryColors(): Promise<CachedCategoryColors | null> {
  return getById<CachedCategoryColors>('categoryColors', 'global')
}

export async function cacheCategoryColors(colors: CachedCategoryColors['data']): Promise<void> {
  return put('categoryColors', { id: 'global', data: colors, updatedAt: new Date().toISOString() })
}

// Reading-progress sync queue (Stage 5.5) — stored in IndexedDB so the service
// worker can replay it from a `sync` event even after the tab is closed.
export type PendingProgressRecord = {
  id: string // book_id
  page: number
  total_pages?: number | null
  percent?: number
  updated_at: string
  // R13: only the short-lived access token (JWT, 15-minute TTL) is ever stored
  // in IndexedDB — never the refresh token. accessTokenExpiresAt records the
  // JWT `exp` (epoch seconds) so the SW replay can decide up-front whether the
  // stored credential is usable; once expired the replay routes a refresh
  // through the main thread (the owner of the /auth/refresh flow) instead of
  // sending an expired bearer. Written only when the record was staged.
  accessToken?: string
  accessTokenExpiresAt?: number
  // API base URL (cross-origin) so the SW replay can target the right host.
  apiBase?: string
}

export async function getAllPendingProgress(): Promise<PendingProgressRecord[]> {
  return getAll<PendingProgressRecord>('pendingProgress')
}

export async function stagePendingProgress(record: PendingProgressRecord): Promise<void> {
  return put('pendingProgress', record)
}

export async function removePendingProgress(bookId: string): Promise<void> {
  return del('pendingProgress', bookId)
}

export async function clearAllPendingProgress(): Promise<void> {
  return clearStore('pendingProgress')
}

// Clear all
export async function clearAllLibraryData(): Promise<void> {
  for (const store of STORES) {
    if (store === 'pendingProgress') continue // unsynced reading progress is not library data
    await clearStore(store)
  }
}
