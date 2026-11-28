'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { booksApi } from '@/lib/api/books'
import apiClient from '@/lib/api/client'
import { libraryApi } from '@/lib/api/library'
import { reviewsApi } from '@/lib/api/reviews'
import { API_BASE_URL } from '@/lib/api/constants'
import * as db from '@/lib/db/indexed-db'
import { getCategoryColors } from '@/lib/data/category-colors'
import { useLanguage } from '@/lib/hooks/use-language'
import { useAuthStore } from '@/lib/stores/auth-store'
import { bookOutToBook } from '@/lib/utils/book-mappers'
import type { BookOut } from '@/lib/types/api'
import type { Book, BookDetail } from '@/lib/types/explore'

export type DownloadState = 'idle' | 'fetching' | 'saving' | 'done' | 'blocked' | 'error'

// FP-2.1 (P0): the SW caches book metadata under the ABSOLUTE request URL so
// the cross-origin offline library/discover surfaces can serve it. The message
// carries the API base (and the exact URL) so the SW builds a key that matches
// the real GET /api/v1/books/{id} request — see public/sw.js cacheBookRecord().
function postCacheBookMessage(id: string, book: BookDetail) {
  if (typeof window === 'undefined') return
  if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return
  const url = `${API_BASE_URL}/books/${id}`
  navigator.serviceWorker.controller.postMessage({
    type: 'CACHE_BOOK',
    baseUrl: API_BASE_URL,
    url,
    book: { id, title: book.title, author: book.author, cover: book.cover },
  })
}

// FP-2.2: storage-pressure gate. Returns null when the download may proceed,
// otherwise a human-readable reason. >80% usage warns (best-effort log);
// ≥95% blocks so a large content save is unlikely to blow the quota.
async function checkStoragePressure(): Promise<{ blocked: boolean; message: string | null }> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return { blocked: false, message: null }
  }
  const estimate = await navigator.storage.estimate()
  const usage = estimate.usage || 0
  const quota = estimate.quota || 0
  if (quota <= 0) return { blocked: false, message: null }
  const ratio = usage / quota
  if (ratio >= 0.95) return { blocked: true, message: 'book.download_quota_full' }
  if (ratio > 0.8) {
    // eslint-disable-next-line no-console
    console.warn('[downloads] storage quota nearly exceeded')
  }
  return { blocked: false, message: null }
}

function bookOutToDetail(book: BookOut): BookDetail {
  const colors = getCategoryColors(book.category_name || '')
  return {
    id: String(book.id),
    title: book.title,
    author: book.author,
    category: book.category_name || '',
    categoryColor: colors.fg,
    cover: book.cover_url || '/placeholder.svg',
    rating: 0,
    year: book.pub_year,
    saved: false,
    license: book.license,
    provenance: book.provenance,
    fileSize: book.file_size_mb > 0 ? `${book.file_size_mb} MB` : undefined,
    reviewsCount: 0,
    synopsis: book.description?.slice(0, 200) || '',
    description: book.description || '',
    tags: book.tags || [],
    breadcrumbs: book.category_name ? [book.category_name] : [],
    similar: [],
    related: [],
  }
}

export function useBookDetail(bookId: string, initialBook?: BookDetail | null) {
  const { t } = useLanguage()
  // R5-01: the access token lives in memory only (C-008), so on EVERY page load
  // the first request would otherwise fire before AuthInit has minted a token
  // from the stored refresh token. GET /books/{id} is tenant-scoped: anonymous
  // it resolves against the shared DEFAULT catalog and answers 404, which the
  // interceptor cannot repair (it only retries on 401). The result was a
  // permanent "Not Found" on every real page load for a tenant's own book.
  // Waiting for initialization costs anonymous visitors nothing once resolved
  // and lets the authenticated fetch run with a real bearer.
  const isInitialized = useAuthStore((s) => s.isInitialized)
  // Stable primitive so the SSR-provided book can take part in the effect deps
  // without re-running the fetch on every parent re-render.
  const hasInitialBook = initialBook != null
  const [book, setBook] = useState<BookDetail | null>(initialBook ?? null)
  const [similarBooks, setSimilarBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(!initialBook)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null)
  const [downloaded, setDownloaded] = useState(false)
  const [downloadState, setDownloadState] = useState<DownloadState>('idle')
  const [downloadMessage, setDownloadMessage] = useState<string | null>(null)
  const downloadAbortRef = useRef<AbortController | null>(null)

  // FP-2.2: cancel an in-flight download (aborts the content fetch; nothing is
  // written to IndexedDB until the whole content payload is validated).
  const cancelDownload = useCallback(() => {
    downloadAbortRef.current?.abort()
    downloadAbortRef.current = null
    setDownloadState((s) => (s === 'done' || s === 'blocked' ? s : 'idle'))
    setDownloadMessage(null)
  }, [])

  // FP-2.2: never leave a half-cancelled fetch racing after unmount.
  useEffect(() => () => downloadAbortRef.current?.abort(), [])

  useEffect(() => {
    // R5-01: hold the fetch until the session is known. A skipped pass must not
    // clear a book the SSR pass already provided, and must not leave the
    // skeleton up forever either — setLoading(false) at the bottom covers both.
    if (!isInitialized) {
      setLoading(!hasInitialBook)
      return
    }

    let cancelled = false

    async function fetchBook() {
      setLoading(true)
      setError(null)
      const numId = parseInt(bookId, 10)

      if (!isNaN(numId)) {
        try {
          const response = await booksApi.getById(numId)
          if (cancelled) return
          const detail = bookOutToDetail(response.data)
          setBook(detail)
          postCacheBookMessage(String(numId), detail)

          try {
            const savedBooks = await libraryApi.getSavedBooks()
            if (!cancelled) {
              setSaved(savedBooks.some((b) => b.id === String(numId)))
            }
          } catch {
            setSaved(false)
          }

          try {
            // T3.3: one same-category query (excluding this book) feeds a
            // single "similar books" carousel — the separate related-books
            // row was always empty and has been removed.
            const similarRes = await booksApi.search({
              category_id: response.data.category_id,
              page: 1,
              page_size: 10,
            })
            if (!cancelled) {
              setSimilarBooks(
                similarRes.data.results
                  .filter((b) => b.id !== numId)
                  .slice(0, 10)
                  .map((b) => bookOutToBook(b)),
              )
            }
          } catch {
            // similar books not available
          }

          try {
            const bookReviews = await reviewsApi.getByBookId(numId)
            if (!cancelled && bookReviews.length > 0) {
              const avgRating = bookReviews.reduce((s, r) => s + r.rating, 0) / bookReviews.length
              setBook((prev) => prev ? { ...prev, rating: avgRating, reviewsCount: bookReviews.length } : prev)
            }
          } catch {
            // reviews not available
          }

          setLoading(false)
          return
        } catch (e) {
          if (!cancelled) setError(e instanceof Error ? e.message : t('book.load_error'))
        }
      }

      if (!cancelled) {
        setLoading(false)
      }
    }

    fetchBook()
    return () => { cancelled = true }
  }, [bookId, isInitialized, hasInitialBook])

  const handleDownload = useCallback(async () => {
    const numId = parseInt(bookId, 10)
    if (isNaN(numId) || downloadState === 'fetching' || downloadState === 'saving') return

    // FP-2.2: refuse to start when storage is at quota; warn before it.
    const pressure = await checkStoragePressure()
    if (pressure.blocked) {
      setDownloadMessage(pressure.message)
      setDownloadState('blocked')
      return
    }

    const abort = new AbortController()
    downloadAbortRef.current = abort
    setDownloadMessage(null)

    try {
      // Track progress: content fetch → validate → persist.
      setDownloadState('fetching')

      // Fetch book content for offline reading.
      const { readerApi } = await import('@/lib/api/reader')
      const contentResult = await readerApi.getBookContent(numId, undefined, abort.signal)

      // FP-1: canonical envelope — only a `ready` payload can be saved.
      // Still extracting or a 400-failed result means the book has nothing
      // offline yet; do NOT mark it downloaded (see 2.1a).
      if (abort.signal.aborted) return
      if (contentResult.status !== 'ready') {
        setDownloadMessage('book.download_not_ready')
        setDownloadState('error')
        return
      }

      const content = contentResult
      setDownloadState('saving')

      // Save content to IndexedDB for offline reading. Offline storage keeps
      // the flat paragraph/pages projection; the canonical paragraphs carry
      // page numbers per paragraph.
      await db.saveDownloadedContent({
        id: String(numId),
        title: book?.title || '',
        author: book?.author || '',
        cover: book?.cover || '/placeholder.svg',
        paragraphs: content.paragraphs.map((p) => p.text),
        pages: content.paragraphs.map((p) => p.page ?? Number.NaN),
        chapters: content.chapters,
      })

      if (abort.signal.aborted) return

      // Mark as downloaded with offline metadata (size/format are derived from
      // what the book detail knows; BP-2 will replace them server-side).
      await db.markDownloaded({
        id: String(numId),
        title: book?.title || '',
        author: book?.author || '',
        cover: book?.cover || '/placeholder.svg',
        category: book?.category,
        size: book?.fileSize,
        updatedAt: new Date().toISOString(),
        addedAt: new Date().toISOString(),
        downloaded: true,
      })
      setDownloaded(true)

      // Register the package with the server-side offline registry too.
      // The library hook reads GET /offline/downloads as "the source of truth
      // for the Downloads tab" and only falls back to IndexedDB on failure —
      // but nothing in the UI ever called POST /offline/downloads/{id}, so that
      // branch could only ever return packages created outside the app. Now the
      // download the user just made is registered for this device. Best-effort:
      // the offline save above already succeeded.
      const { offlineApi } = await import('@/lib/api/offline')
      offlineApi.download(String(numId)).catch(() => {})

      // FP-2.1: prefetch the cover + metadata into the SW cache so the book is
      // reachable (covers/titles) from the offline library even cross-origin.
      postCacheBookMessage(String(numId), {
        ...(book as BookDetail),
        id: String(numId),
        title: book?.title || '',
        author: book?.author || '',
        cover: book?.cover || '/placeholder.svg',
      })

      setDownloadState('done')

      // Also trigger the file download through the token-gated storage proxy.
      // L-3: the signed token now travels in the X-Download-Token header, never
      // in the URL query string, so it cannot leak through access logs/proxies.
      try {
        const response = await booksApi.getDownloadUrl(numId)
        const { download_url: url, token } = response.data
        setDownloadUrl(url)
        if (url && token) {
          const blobResponse = await apiClient.get<Blob>(url, {
            responseType: 'blob',
            headers: { 'X-Download-Token': token },
          })
          const objectUrl = URL.createObjectURL(blobResponse.data)
          const anchor = document.createElement('a')
          anchor.href = objectUrl
          anchor.download = `book-${numId}.pdf`
          document.body.appendChild(anchor)
          anchor.click()
          anchor.remove()
          URL.revokeObjectURL(objectUrl)
        }
      } catch {
        // The offline save already succeeded above — a failed streaming
        // download must not flip the UI back into an error state.
        setDownloadUrl(null)
      }
    } catch {
      if (abort.signal.aborted) {
        setDownloadState('idle')
        return
      }
      setDownloadMessage('book.download_error')
      setDownloadState('error')
    } finally {
      if (downloadAbortRef.current === abort) downloadAbortRef.current = null
    }
  }, [bookId, book, downloadState])

  const toggleSave = useCallback(async () => {
    const numId = parseInt(bookId, 10)
    if (isNaN(numId)) return
    const wasSaved = saved
    setSaved(!wasSaved)
    try {
      if (wasSaved) {
        await libraryApi.unsaveBook(String(numId))
      } else {
        await libraryApi.saveBook(String(numId))
      }
    } catch {
      setSaved(wasSaved)
    }
  }, [bookId, saved])

  // Recomputes rating/reviewsCount from GET /books/{id}/reviews — call after
  // a successful review submission so the header stays in sync.
  const refreshRating = useCallback(async () => {
    const numId = parseInt(bookId, 10)
    if (isNaN(numId)) return
    try {
      const bookReviews = await reviewsApi.getByBookId(numId)
      if (bookReviews.length > 0) {
        const avgRating = bookReviews.reduce((s, r) => s + r.rating, 0) / bookReviews.length
        setBook((prev) => prev ? { ...prev, rating: avgRating, reviewsCount: bookReviews.length } : prev)
      }
    } catch {
      // reviews not available — keep current values
    }
  }, [bookId])

  const handleShare = useCallback(async () => {
    if (navigator.share && book) {
      try {
        await navigator.share({
          title: book.title,
          text: `📖 ${book.title} — ${book.author}`,
          url: window.location.href,
        })
      } catch {
        // user cancelled
      }
    }
  }, [book])

  return {
    book,
    similarBooks,
    loading,
    error,
    saved,
    downloaded,
    downloadState,
    downloadMessage,
    downloadUrl,
    handleDownload,
    cancelDownload,
    toggleSave,
    handleShare,
    refreshRating,
  }
}
