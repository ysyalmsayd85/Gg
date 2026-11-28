'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useLibraryStore } from '@/lib/stores/library-store'
import { libraryApi } from '@/lib/api/library'
import { offlineApi } from '@/lib/api/offline'
import { getDeviceId } from '@/lib/utils/device-id'
import * as db from '@/lib/db/indexed-db'
import type { LibraryBook, Collection, LibraryTabId } from '@/lib/types/library'

function filterBooksByTab(books: LibraryBook[], tab: LibraryTabId): LibraryBook[] {
  switch (tab) {
    case 'saved':
      return books
    case 'downloaded':
      return books.filter((b) => b.downloaded)
    default:
      return books
  }
}

function sortBooks(books: LibraryBook[], sort: string): LibraryBook[] {
  switch (sort) {
    case 'title':
      return [...books].sort((a, b) => a.title.localeCompare(b.title, 'ar'))
    case 'author':
      return [...books].sort((a, b) => a.author.localeCompare(b.author, 'ar'))
    case 'rating':
      return [...books].sort((a, b) => (b.rating || 0) - (a.rating || 0))
    case 'recent':
    default:
      return [...books].sort((a, b) => {
        const aTime = new Date(a.addedAt || 0).getTime()
        const bTime = new Date(b.addedAt || 0).getTime()
        return bTime - aTime
      })
  }
}

export function useLibrary() {
  const books = useLibraryStore((s) => s.books)
  const collections = useLibraryStore((s) => s.collections)
  const activeTab = useLibraryStore((s) => s.activeTab)
  const sort = useLibraryStore((s) => s.sort)
  const search = useLibraryStore((s) => s.search)
  const loading = useLibraryStore((s) => s.loading)
  const initialized = useLibraryStore((s) => s.initialized)
  const view = useLibraryStore((s) => s.view)
  const tabs = useLibraryStore((s) => s.tabs)

  const setBooks = useLibraryStore((s) => s.setBooks)
  const setCollections = useLibraryStore((s) => s.setCollections)
  const setActiveTab = useLibraryStore((s) => s.setActiveTab)
  const setView = useLibraryStore((s) => s.setView)
  const setSort = useLibraryStore((s) => s.setSort)
  const setSearch = useLibraryStore((s) => s.setSearch)
  const setLoading = useLibraryStore((s) => s.setLoading)
  const setInitialized = useLibraryStore((s) => s.setInitialized)

  const addBook = useLibraryStore((s) => s.addBook)
  const removeBook = useLibraryStore((s) => s.removeBook)
  const updateBook = useLibraryStore((s) => s.updateBook)
  const addCollection = useLibraryStore((s) => s.addCollection)
  const updateCollectionAction = useLibraryStore((s) => s.updateCollection)
  const removeCollection = useLibraryStore((s) => s.removeCollection)
  const addToCollection = useLibraryStore((s) => s.addToCollection)
  const removeFromCollection = useLibraryStore((s) => s.removeFromCollection)

  const [collectionBooks, setCollectionBooks] = useState<Record<string, LibraryBook[]>>({})
  const [downloadedOnly, setDownloadedOnly] = useState<LibraryBook[]>([])
  // T3.3: the Recent tab shows books actually viewed on this device
  // (IndexedDB recentBooks), not a re-sort of saved books.
  const [recentBooks, setRecentBooks] = useState<LibraryBook[]>([])

  useEffect(() => {
    let cancelled = false
    db.getRecentBooks()
      .then((books) => {
        if (!cancelled) setRecentBooks(books)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  // Load data from API or IndexedDB
  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)

      try {
        const [apiBooks, apiCollections, localDownloaded] = await Promise.all([
          libraryApi.getSavedBooks(),
          libraryApi.getCollections(),
          db.getDownloadedBooks(),
        ])
        if (cancelled) return

        // 5.1: reconcile with the server-side offline registry (GET
        // /offline/downloads) so the Downloads tab reflects the backend's
        // record end-to-end. Best-effort — when it fails we keep the local
        // IndexedDB state.
        let serverDownloaded: LibraryBook[] = []
        try {
          const records = await offlineApi.list(getDeviceId() ?? undefined)
          serverDownloaded = records.map(
            (r): LibraryBook => ({
              id: String(r.id),
              title: r.title,
              author: r.author,
              cover: r.cover_url || '/placeholder.svg',
              downloaded: true,
              size:
                typeof r.file_size_mb === 'number' && r.file_size_mb > 0
                  ? `${r.file_size_mb} MB`
                  : undefined,
              addedAt: r.downloaded_at
                ? new Date(r.downloaded_at).toLocaleDateString()
                : undefined,
            }),
          )
        } catch {
          // offline / endpoint unreachable — local state remains authoritative
        }

        let effectiveBooks: LibraryBook[] = []
        if (apiBooks.length > 0) {
          // `downloaded` must mean "bytes are on THIS device". The saved-books
          // API flag is computed from every active offline record regardless of
          // device (get_saved_books_use_case pools all of the user's rows), so a
          // curl-created package registered for `seed-device` flipped this
          // browser's Downloads tab to "2 books available offline / 31 KB used"
          // for books that were never downloaded here — and the tab then offered
          // "Remove all offline content" for packages it does not have. Only the
          // local IndexedDB set and the device-scoped GET /offline/downloads list
          // may set it.
          const downloadedIds = new Set(localDownloaded.map((b) => b.id))
          const serverDownloadedIds = new Set(serverDownloaded.map((b) => b.id))
          effectiveBooks = apiBooks.map((b) => ({
            ...b,
            downloaded: downloadedIds.has(b.id) || serverDownloadedIds.has(b.id),
            size:
              serverDownloaded.find((s) => s.id === b.id)?.size ?? b.size,
          }))
          setBooks(effectiveBooks)
          await Promise.all(effectiveBooks.map((b) => db.saveBook(b)))
        } else {
          const localBooks = await db.getAllSavedBooks()
          if (localBooks.length > 0) {
            setBooks(localBooks)
            effectiveBooks = localBooks
          }
        }
        setDownloadedOnly(
          [...localDownloaded, ...serverDownloaded].filter(
            (d) => !effectiveBooks.some((b) => b.id === d.id),
          ),
        )

        if (apiCollections.length > 0) {
          setCollections(apiCollections)
          await Promise.all(
            apiCollections.map((c) =>
              db.saveCollection({ ...c, covers: c.covers || [], books: c.books || [] }),
            ),
          )
        } else {
          const localCols = await db.getAllCollections()
          if (localCols.length > 0) setCollections(localCols)
        }
      } catch {
        if (cancelled) return
        const [localBooks, localCols, localDownloaded] = await Promise.all([
          db.getAllSavedBooks(),
          db.getAllCollections(),
          db.getDownloadedBooks(),
        ])
        if (localBooks.length > 0) setBooks(localBooks)
        setDownloadedOnly(localDownloaded.filter((d) => !localBooks.some((b) => b.id === d.id)))
        if (localCols.length > 0) setCollections(localCols)
      } finally {
        if (!cancelled) {
          setLoading(false)
          setInitialized(true)
        }
      }
    }

    load()
    return () => { cancelled = true }
  }, [setLoading, setBooks, setCollections, setInitialized])

  // Load books for each collection
  useEffect(() => {
    async function loadCollectionBooks() {
      const entries: Record<string, LibraryBook[]> = {}
      for (const c of collections) {
        entries[c.id] = await db.getCollectionBooks(c.id)
      }
      setCollectionBooks(entries)
    }
    if (initialized) loadCollectionBooks()
  }, [collections, initialized, setCollectionBooks])

  const activeBooks = useMemo(() => {
    if (activeTab === 'recent') {
      return sortBooks(recentBooks, sort)
    }
    const base =
      activeTab === 'downloaded'
        ? [...books.filter((b) => b.downloaded), ...downloadedOnly]
        : filterBooksByTab(books, activeTab)
    return sortBooks(base, sort)
  }, [books, activeTab, sort, downloadedOnly, recentBooks])

  const searchResults = useMemo(() => {
    if (!search.trim()) return activeBooks
    const q = search.toLowerCase()
    return activeBooks.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.category || '').toLowerCase().includes(q),
    )
  }, [activeBooks, search])

  const toggleSave = useCallback(
    async (book: LibraryBook) => {
      const prevBooks = useLibraryStore.getState().books
      const exists = prevBooks.find((b) => b.id === book.id)
      try {
        if (exists) {
          removeBook(book.id)
          await Promise.all([db.unsaveBook(book.id), libraryApi.unsaveBook(book.id)])
        } else {
          addBook(book)
          await Promise.all([db.saveBook(book), libraryApi.saveBook(book.id)])
        }
      } catch {
        // M-23: revert the optimistic mutation when the API (or IndexedDB)
        // write fails, so the UI never shows a save state the server rejects.
        setBooks(prevBooks)
      }
    },
    [setBooks, removeBook, addBook],
  )

  const markDownloaded = useCallback(
    async (book: LibraryBook) => {
      const savedIds = new Set(useLibraryStore.getState().books.map((b) => b.id))
      updateBook(book.id, { downloaded: true })
      if (!savedIds.has(book.id)) {
        setDownloadedOnly((prev) =>
          prev.some((b) => b.id === book.id) ? prev : [{ ...book, downloaded: true }, ...prev],
        )
      }
      await db.markDownloaded(book)
    },
    [updateBook],
  )

  const removeDownload = useCallback(
    async (book: LibraryBook) => {
      updateBook(book.id, { downloaded: false })
      setDownloadedOnly((prev) => prev.filter((b) => b.id !== book.id))
      await Promise.all([
        db.removeDownloaded(book.id),
        db.removeDownloadedContent(book.id),
        // 5.1: also clear the server-side offline package (best-effort).
        offlineApi.remove(book.id, getDeviceId() ?? undefined).catch(() => {}),
      ])
    },
    [updateBook],
  )

  // FP-2.2: remove ALL offline downloads (metadata + content) at once.
  const removeAllDownloads = useCallback(async () => {
    const downloadedIds = useLibraryStore.getState().books.filter((b) => b.downloaded).map((b) => b.id)
    setDownloadedOnly([])
    downloadedIds.forEach((id) => updateBook(id, { downloaded: false }))
    await db.clearDownloads()
    // 5.1: clear every server-side offline package for this device (best-effort).
    const deviceId = getDeviceId()
    await Promise.all(
      downloadedIds.map((id) => offlineApi.remove(id, deviceId ?? undefined).catch(() => {})),
    )
  }, [setDownloadedOnly, updateBook])

  // Collection operations
  const createCollection = useCallback(
    async (name: string, description?: string) => {
      // Optimistic with a temporary id, but the SERVER id is what every later
      // call must use: addBookToCollection/removeBookFromCollection POST to
      // /users/me/collections/{id}/books and 404 on a `col-<timestamp>` id. A
      // failed create is rolled back so no phantom collection survives.
      const tempId = `col-${Date.now()}`
      const optimistic: Collection = {
        id: tempId,
        name,
        description,
        covers: [],
        bookCount: 0,
        books: [],
      }
      addCollection(optimistic)
      try {
        const created = await libraryApi.createCollection({ name, description })
        const realId = created?.id
        const finalCol: Collection =
          realId && realId !== tempId
            ? { ...optimistic, id: realId, bookCount: created.bookCount ?? 0, covers: created.covers ?? [] }
            : optimistic
        if (realId && realId !== tempId) {
          removeCollection(tempId)
          addCollection(finalCol)
        }
        await db.saveCollection(finalCol)
        return finalCol
      } catch (e) {
        removeCollection(tempId)
        await db.deleteCollection(tempId).catch(() => {})
        throw e
      }
    },
    [addCollection, removeCollection],
  )

  const updateCollection = useCallback(
    async (id: string, data: { name?: string; description?: string }) => {
      const prev = useLibraryStore.getState().collections
      updateCollectionAction(id, data)
      try {
        await Promise.all([libraryApi.updateCollection(id, data), db.saveCollection({
          ...(prev.find((c) => c.id === id) as Collection),
          ...data,
        })])
      } catch (e) {
        // M-23 parity with toggleSave: never leave a rename the server rejected
        // sitting in the store.
        setCollections(prev)
        throw e
      }
    },
    [updateCollectionAction, setCollections],
  )

  const deleteCollection = useCallback(
    async (id: string) => {
      const prev = useLibraryStore.getState().collections
      const col = prev.find((c) => c.id === id)
      if (col) {
        await db.deleteCollection(id)
        await libraryApi.deleteCollection(id)
      }
      removeCollection(id)
    },
    [removeCollection],
  )

  const addBookToCollection = useCallback(
    async (collectionId: string, book: LibraryBook) => {
      addToCollection(collectionId, book)
      await Promise.all([
        db.addBookToCollection(collectionId, book.id),
        libraryApi.addBookToCollection(collectionId, book.id),
      ])
    },
    [addToCollection],
  )

  const removeBookFromCollection = useCallback(
    async (collectionId: string, bookId: string) => {
      removeFromCollection(collectionId, bookId)
      await Promise.all([
        db.removeBookFromCollection(collectionId, bookId),
        libraryApi.removeBookFromCollection(collectionId, bookId),
      ])
    },
    [removeFromCollection],
  )

  return {
    books: searchResults,
    allBooks: books,
    // The collections list endpoint carries no cover mosaic, so it is derived
    // from the member books IndexedDB has for this device; a collection that
    // already has covers (locally created, or already reconciled) keeps them.
    collections: collections.map((c) => {
      const books = collectionBooks[c.id] || []
      const covers = c.covers?.length
        ? c.covers
        : books.map((b) => b.cover).filter(Boolean).slice(0, 4)
      return { ...c, books, covers }
    }),
    collectionBooks,
    activeTab,
    view,
    sort,
    search,
    loading,
    tabs,
    setActiveTab,
    setView,
    setSort,
    setSearch,
    toggleSave,
    markDownloaded,
    removeDownload,
    removeAllDownloads,
    createCollection,
    updateCollection,
    deleteCollection,
    addBookToCollection,
    removeBookFromCollection,
  }
}
