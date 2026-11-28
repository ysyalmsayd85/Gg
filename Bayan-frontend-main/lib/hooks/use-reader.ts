'use client'

import { useEffect, useCallback, useState } from 'react'
import { useReaderStore } from '@/lib/stores/reader-store'
import { readerApi, normalizeParagraphPages, paragraphPages, assertPageIntegrity } from '@/lib/api/reader'
import { booksApi } from '@/lib/api/books'
import { loadDev } from '@/lib/utils/load-dev'
import { isFeatureEnabled } from '@/lib/feature-flags'
import { useLanguage } from '@/lib/hooks/use-language'
import { resolveStartPosition } from '@/lib/hooks/use-reading-sync'
import * as db from '@/lib/db/indexed-db'
const readerFixtures = loadDev<typeof import('@/lib/dev-fixtures/reader-data')>('reader-data')
import type { Bookmark, HighlightAnchor, Note } from '@/lib/types/reader'
import { DEFAULT_HIGHLIGHT_COLOR } from '@/lib/types/reader'

const EXTRACTING_BASE_DELAY = 2000
const EXTRACTING_MAX_DELAY = 30_000
const EXTRACTING_MAX_ATTEMPTS = 12

/**
 * FP-1.4: poll interval for an in-flight extraction. When the backend reports
 * an ETA, pace the polls halfway through the remaining estimate (clamped to the
 * base/cap window) instead of using a blind backoff; without an ETA fall back
 * to the fixed 2s → 30s exponential backoff.
 */
export function extractionDelayMs(
  result: { eta_seconds?: number },
  attempt: number,
): number {
  const etaSeconds = result.eta_seconds
  if (typeof etaSeconds === 'number' && Number.isFinite(etaSeconds) && etaSeconds > 0) {
    return Math.min(
      Math.max(Math.round(etaSeconds * 500), EXTRACTING_BASE_DELAY),
      EXTRACTING_MAX_DELAY,
    )
  }
  return Math.min(EXTRACTING_BASE_DELAY * 2 ** (attempt - 1), EXTRACTING_MAX_DELAY)
}

function generateId(): string {
  return `r-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

// Server notes win; the device-local cache only fills in anchors the backend
// does not persist yet (pending schema extension — see T2.1).
function mergeLocalAnchors(bookId: string, notes: Note[]): Note[] {
  const cached = useReaderStore.getState().loadNoteAnchors(bookId)
  if (!Object.keys(cached).length) return notes
  return notes.map((note) =>
    note.anchor || !cached[note.id] ? note : { ...note, anchor: cached[note.id] },
  )
}

export function useReader(bookId: string | null) {
  const { t } = useLanguage()
  const bookMeta = useReaderStore((s) => s.bookMeta)
  const paragraphs = useReaderStore((s) => s.paragraphs)
  const pages = useReaderStore((s) => s.pages)
  const chapters = useReaderStore((s) => s.chapters)
  const bookmarks = useReaderStore((s) => s.bookmarks)
  const notes = useReaderStore((s) => s.notes)
  const presets = useReaderStore((s) => s.presets)
  const loading = useReaderStore((s) => s.loading)
  const error = useReaderStore((s) => s.error)
  const [extracting, setExtracting] = useState(false)
  // FP-1.4: live progress bookended by the backend's EXTRACTING envelope so the
  // reader can show a determinate progress bar (with ETA) instead of a spinner.
  const [extractionProgress, setExtractionProgress] = useState<number | null>(null)
  const [extractionEta, setExtractionEta] = useState<number | null>(null)

  useEffect(() => {
    if (!bookId) return

    let cancelled = false

    async function load() {
      useReaderStore.getState().setLoading(true)
      useReaderStore.getState().setBookId(bookId)
      useReaderStore.getState().setError(null)
      setExtracting(false)
      setExtractionProgress(null)
      setExtractionEta(null)

      const numId = bookId ? parseInt(bookId, 10) : NaN

      if (!isNaN(numId)) {
        // Check if book is downloaded for offline reading
        const downloadedContent = await db.getDownloadedContent(String(numId)).catch(() => null)

        try {
          // If offline and we have downloaded content, use it
          if (!navigator.onLine && downloadedContent) {
            const savedPage = useReaderStore.getState().loadPosition(bookId ?? undefined)
            const pages = normalizeParagraphPages(downloadedContent.pages, downloadedContent.paragraphs.length) ?? []
            const totalPages = pages.length
              ? pages.reduce((max, p) => Math.max(max, p), 1)
              : Math.ceil(downloadedContent.paragraphs.length / 5)

            useReaderStore.getState().setBookMeta({
              title: downloadedContent.title,
              author: downloadedContent.author,
              currentPage: Math.min(savedPage, totalPages),
              totalPages,
            })
            useReaderStore.getState().setPages(pages)
            useReaderStore.getState().setParagraphs(downloadedContent.paragraphs)
            useReaderStore.getState().setChapters(downloadedContent.chapters ?? [])
            useReaderStore.getState().setBookmarks([])
            useReaderStore.getState().setNotes([])
            setExtracting(false)
            if (!cancelled) useReaderStore.getState().setLoading(false)
            return
          }

          // Poll while the backend is still extracting the book content.
          let contentResult = await readerApi.getBookContent(numId)
          let attempt = 0
          // FP-1.4: surface the backend's live progress/ETA immediately so the
          // reader shows a determinate progress bar, not a static spinner.
          if (contentResult.status === 'EXTRACTING') {
            setExtracting(true)
            useReaderStore.getState().setLoading(false)
            setExtractionProgress(contentResult.progress_percent ?? null)
            setExtractionEta(contentResult.eta_seconds ?? null)
          }
          while (contentResult.status === 'EXTRACTING' && !cancelled) {
            attempt += 1
            if (attempt >= EXTRACTING_MAX_ATTEMPTS) {
              useReaderStore.getState().setError(t('reader.extracting_timeout'))
              return
            }
            const delay = extractionDelayMs(contentResult, attempt)
            await new Promise((resolve) => setTimeout(resolve, delay))
            if (cancelled) return
            contentResult = await readerApi.getBookContent(numId)
            if (contentResult.status === 'EXTRACTING') {
              setExtractionProgress(contentResult.progress_percent ?? null)
              setExtractionEta(contentResult.eta_seconds ?? null)
            }
          }
          if (cancelled) return

          // The poll loop exits only once status leaves EXTRACTING.
          if (contentResult.status === 'EXTRACTING') return

          // FP-1: the content endpoint rejected the request (400) — surface a
          // typed error rather than rendering anything.
          if (contentResult.status === 'FAILED') {
            // FP-1.3: distinguish a rejected request (400) from content that
            // failed the integrity checks, so the reader explains why it
            // refuses to render instead of printing garbage.
            const integrityRejected =
              contentResult.reason === 'CONTENT_INVALID'
            useReaderStore.getState().setError(
              t(integrityRejected ? 'reader.content_integrity_error' : 'reader.load_content_error'),
            )
            if (!cancelled) useReaderStore.getState().setLoading(false)
            return
          }
          setExtracting(false)

          const content = contentResult

          // Book content endpoint does not return title/author — fetch from /books/{id}.
          let title = ''
          let author = ''
          let bookPages: number | null = null
          try {
            const metaResp = await booksApi.getById(numId)
            title = metaResp.data.title
            author = metaResp.data.author
            // FP-1.3: the published page count travels on GET /books/{id} once
            // BP-1 ships it (not in the current BookOut schema). Captured here
            // so the max(page) ≤ book.pages guard is ready for it.
            const rawPages = (metaResp.data as unknown as { pages?: number | null }).pages
            bookPages =
              typeof rawPages === 'number' && Number.isFinite(rawPages) && rawPages >= 1
                ? rawPages
                : null
          } catch {
            /* keep fallback values */
          }
          if (cancelled) return

          const savedPage = useReaderStore.getState().loadPosition(bookId ?? undefined)
          // FP-1: derive the render-time page list from the canonical
          // per-paragraph pages; fall back to the ÷5 heuristic when unset.
          const pages = paragraphPages(content.paragraphs) ?? []
          const totalPages = pages.length
            ? pages.reduce((max, p) => Math.max(max, p), 1)
            : Math.ceil(content.paragraphs.length / 5)

          // FP-1.3 (T5): pages must be monotonic, start at 1 and never exceed
          // the published page count. A broken page sequence means the reader
          // cannot navigate reliably — surface the error, do not render.
          const pageIssues = assertPageIntegrity(pages, bookPages)
          if (pageIssues.length > 0) {
            // eslint-disable-next-line no-console
            console.warn(
              `[reader] page integrity rejected (book ${numId}): ${pageIssues.join('; ')}`,
            )
            useReaderStore.getState().setError(t('reader.page_numbers_invalid'))
            if (!cancelled) useReaderStore.getState().setLoading(false)
            return
          }

          // T2.2: adopt a newer server-saved position (if any) before the
          // content renders so the resume-scroll lands on the synced page.
          let effectivePage = savedPage
          if (bookId && isFeatureEnabled('READING_PROGRESS_SYNC')) {
            const synced = await resolveStartPosition(bookId, totalPages).catch(() => null)
            if (cancelled) return
            if (synced != null) effectivePage = synced
          }

          useReaderStore.getState().setBookMeta({
            title,
            author,
            currentPage: Math.min(effectivePage, totalPages),
            totalPages,
          })
          useReaderStore.getState().setPages(pages)
          useReaderStore.getState().setParagraphs(content.paragraphs.map((p) => p.text))
          useReaderStore.getState().setChapters(content.chapters ?? [])

          const [bookmarksResult, notesResult] = await Promise.all([
            readerApi.getBookmarks(numId),
            readerApi.getNotes(numId),
          ])

          if (cancelled) return

          useReaderStore.getState().setBookmarks(bookmarksResult)
          useReaderStore.getState().setNotes(mergeLocalAnchors(bookId!, notesResult))
        } catch {
          if (cancelled) return
          
          // Fallback to downloaded content if available
          if (downloadedContent) {
            const savedPage = useReaderStore.getState().loadPosition(bookId ?? undefined)
            const pages = normalizeParagraphPages(downloadedContent.pages, downloadedContent.paragraphs.length) ?? []
            const totalPages = pages.length
              ? pages.reduce((max, p) => Math.max(max, p), 1)
              : Math.ceil(downloadedContent.paragraphs.length / 5)

            useReaderStore.getState().setBookMeta({
              title: downloadedContent.title,
              author: downloadedContent.author,
              currentPage: Math.min(savedPage, totalPages),
              totalPages,
            })
            useReaderStore.getState().setPages(pages)
            useReaderStore.getState().setParagraphs(downloadedContent.paragraphs)
            useReaderStore.getState().setChapters(downloadedContent.chapters ?? [])
            useReaderStore.getState().setBookmarks([])
            useReaderStore.getState().setNotes([])
          } else {
            useReaderStore.getState().setError(t('reader.load_content_error'))
            const savedPage = useReaderStore.getState().loadPosition(bookId ?? undefined)
            const mockPageParagraphs = readerFixtures?.mockPageParagraphs ?? []
            const totalPages = Math.ceil(mockPageParagraphs.length / 5)
            useReaderStore.getState().setBookMeta({
              title: readerFixtures?.mockBook?.title ?? '',
              author: readerFixtures?.mockBook?.author ?? '',
              currentPage: Math.min(savedPage, totalPages),
              totalPages,
            })
            useReaderStore.getState().setParagraphs(mockPageParagraphs)
            useReaderStore.getState().setPages([])
            useReaderStore.getState().setChapters([])
            useReaderStore.getState().setBookmarks(readerFixtures?.mockBookmarks ?? [])
            useReaderStore.getState().setNotes(readerFixtures?.mockNotes ?? [])
          }
        }
      } else {
        useReaderStore.getState().setError(t('reader.invalid_id'))
      }

      if (!cancelled) useReaderStore.getState().setLoading(false)
    }

    load()
    return () => { cancelled = true }
  }, [bookId]) // eslint-disable-line react-hooks/exhaustive-deps
  // Store actions use getState() (always latest), setExtracting is stable React dispatch

  const addBookmark = useCallback(
    async (label?: string) => {
      const { bookMeta: meta } = useReaderStore.getState()
      const page = meta?.currentPage || 1
      const newBm: Bookmark = {
        id: generateId(),
        page,
        label: label || t('reader.bookmark_page_label', { page }),
        savedAt: new Date().toISOString(),
      }
      useReaderStore.getState().addBookmark(newBm)

      const numId = parseInt(bookId || '', 10)
      if (!isNaN(numId)) {
        try {
          const created = await readerApi.createBookmark(numId, { page, label: newBm.label })
          useReaderStore.getState().updateBookmark(newBm.id, { id: created.id, savedAt: created.savedAt || newBm.savedAt })
        } catch (error) {
          useReaderStore.getState().removeBookmark(newBm.id)
          throw error
        }
      }
    },
    [bookId],
  )

  const removeBookmark = useCallback(
    async (id: string) => {
      const snapshot = useReaderStore.getState().bookmarks
      useReaderStore.getState().removeBookmark(id)
      const numId = parseInt(bookId || '', 10)
      if (!isNaN(numId)) {
        try {
          await readerApi.deleteBookmark(numId, id)
        } catch (error) {
          useReaderStore.getState().setBookmarks(snapshot)
          throw error
        }
      }
    },
    [bookId],
  )

  const addNote = useCallback(
    async (data: { quote: string; note?: string; color?: string }) => {
      const { bookMeta: meta } = useReaderStore.getState()
      const page = meta?.currentPage || 1
      const newNote: Note = {
        id: generateId(),
        page,
        quote: data.quote,
        note: data.note,
        color: data.color || '#1D4ED8',
        createdAt: new Date().toISOString(),
      }
      useReaderStore.getState().addNote(newNote)

      const numId = parseInt(bookId || '', 10)
      if (!isNaN(numId)) {
        try {
          const created = await readerApi.createNote(numId, {
            page,
            quote: data.quote,
            note: data.note,
            color: newNote.color,
          })
          useReaderStore.getState().updateNote(newNote.id, { id: created.id, createdAt: created.createdAt || newNote.createdAt })
        } catch (error) {
          useReaderStore.getState().removeNote(newNote.id)
          throw error
        }
      }
    },
    [bookId],
  )

  const addHighlight = useCallback(
    async (quote: string, anchor?: HighlightAnchor) => {
      const { bookMeta: meta } = useReaderStore.getState()
      const page = meta?.currentPage || 1
      const newNote: Note = {
        id: generateId(),
        page,
        quote,
        color: DEFAULT_HIGHLIGHT_COLOR,
        createdAt: new Date().toISOString(),
        ...(anchor ? { anchor } : {}),
      }
      useReaderStore.getState().addNote(newNote)
      if (bookId && anchor) {
        useReaderStore.getState().saveNoteAnchor(bookId, newNote.id, anchor)
      }

      const numId = parseInt(bookId || '', 10)
      if (!isNaN(numId)) {
        try {
          const created = await readerApi.createNote(numId, {
            page,
            quote,
            color: newNote.color,
            ...(anchor ? { anchor } : {}),
          })
          if (created.id !== newNote.id) {
            if (anchor && bookId) {
              useReaderStore.getState().saveNoteAnchor(bookId, created.id, anchor)
              useReaderStore.getState().removeNoteAnchor(bookId, newNote.id)
            }
            useReaderStore.getState().updateNote(newNote.id, { id: created.id, createdAt: created.createdAt || newNote.createdAt })
          }
        } catch (error) {
          if (bookId && anchor) {
            useReaderStore.getState().removeNoteAnchor(bookId, newNote.id)
          }
          useReaderStore.getState().removeNote(newNote.id)
          throw error
        }
      }
    },
    [bookId],
  )

  const updateNoteColor = useCallback(
    async (id: string, color: string) => {
      // R21: capture the pre-mutation colour before the optimistic update — a
      // post-failure snapshot would already contain the new colour and lose it.
      const previousColor = useReaderStore.getState().notes.find((n) => n.id === id)?.color
      useReaderStore.getState().updateNote(id, { color })
      const numId = parseInt(bookId || '', 10)
      if (isNaN(numId)) return
      try {
        const updated = await readerApi.updateNote(numId, id, { color })
        useReaderStore.getState().updateNote(id, { color: updated.color })
      } catch (error) {
        if (previousColor !== undefined) {
          useReaderStore.getState().updateNote(id, { color: previousColor })
        }
        throw error
      }
    },
    [bookId],
  )

  const removeNote = useCallback(
    async (id: string) => {
      const snapshot = useReaderStore.getState().notes
      useReaderStore.getState().removeNote(id)
      if (bookId) {
        useReaderStore.getState().removeNoteAnchor(bookId, id)
      }
      const numId = parseInt(bookId || '', 10)
      if (!isNaN(numId)) {
        try {
          await readerApi.deleteNote(numId, id)
        } catch (error) {
          useReaderStore.getState().setNotes(snapshot)
          throw error
        }
      }
    },
    [bookId],
  )

  const goToPage = useCallback(
    (page: number) => {
      const meta = useReaderStore.getState().bookMeta
      if (!meta) return
      const clamped = Math.max(1, Math.min(page, meta.totalPages))
      useReaderStore.getState().setBookMeta({ ...meta, currentPage: clamped })
      useReaderStore.getState().savePosition(clamped)
    },
    [],
  )

  const setCurrentPage = useCallback(
    (page: number) => {
      const meta = useReaderStore.getState().bookMeta
      if (!meta) return
      const clamped = Math.max(1, Math.min(page, meta.totalPages))
      if (clamped === meta.currentPage) return
      useReaderStore.getState().setBookMeta({ ...meta, currentPage: clamped })
      useReaderStore.getState().savePosition(clamped)
    },
    [],
  )

  return {
    book: bookMeta,
    paragraphs,
    pages,
    chapters,
    bookmarks,
    notes,
    presets,
    loading,
    extracting,
    extractionProgress,
    extractionEta,
    error,
    addBookmark,
    removeBookmark,
    addNote,
    addHighlight,
    updateNoteColor,
    removeNote,
    goToPage,
    setCurrentPage,
  }
}