import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useReader, extractionDelayMs } from '@/lib/hooks/use-reader'
import { useReaderStore } from '@/lib/stores/reader-store'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string, params?: Record<string, string | number>) => {
      const map: Record<string, string> = {
        'reader.load_content_error': 'فشل في تحميل محتوى الكتاب',
        'reader.content_integrity_error': 'محتوى الكتاب يبدو تالفًا أو مقطوعًا ولا يمكن عرضه بأمان',
        'reader.page_numbers_invalid': 'أرقام صفحات الكتاب غير سليمة',
        'reader.invalid_id': 'معرّف كتاب غير صالح',
        'reader.extracting_timeout': 'لا يزال الكتاب قيد التجهيز، حاول لاحقًا',
        'reader.bookmark_page_label': 'صفحة {{page}}',
      }
      const val = map[key] ?? key
      if (params && typeof val === 'string') {
        return Object.entries(params).reduce(
          (s, [k, v]) => s.replace(`{{${k}}}`, String(v)),
          val,
        )
      }
      return val
    },
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/lib/api/reader', async (importOriginal) => ({
  // Keep the real pure helpers (e.g. normalizeParagraphPages); mock the API surface.
  ...(await importOriginal<object>()),
  readerApi: {
    getBookContent: vi.fn(),
    getBookmarks: vi.fn(),
    getNotes: vi.fn(),
    createBookmark: vi.fn(),
    deleteBookmark: vi.fn(),
    createNote: vi.fn(),
    updateNote: vi.fn(),
    deleteNote: vi.fn(),
  },
}))

vi.mock('@/lib/api/books', () => ({
  booksApi: {
    getById: vi.fn(),
  },
}))

vi.mock('@/lib/api/reading-progress', () => ({
  readingProgressApi: {
    get: vi.fn().mockResolvedValue(null),
    put: vi.fn().mockResolvedValue(undefined),
  },
}))

vi.mock('@/lib/db/indexed-db', () => ({
  getDownloadedContent: vi.fn().mockResolvedValue(null),
  saveDownloadedContent: vi.fn(),
  markDownloaded: vi.fn(),
  getDownloadedBooks: vi.fn().mockResolvedValue([]),
  removeDownloadedBook: vi.fn(),
}))

const mockBookDetail = { data: { title: 'Book Title', author: 'Book Author' } }

// FP-1: canned canonical GET /books/{id}/content payload for the reader hook.
function readyContent(texts: string[], pages?: (number | undefined)[]) {
  return {
    status: 'ready' as const,
    book_id: 1,
    language: 'ar',
    chapters: [],
    total_paragraphs: texts.length,
    paragraphs: texts.map((text, index) => ({
      index,
      text,
      ...(pages?.[index] != null ? { page: pages![index] } : {}),
    })),
    extraction: { engine: 'bayan-scanner-v1', quality: 'high' },
  }
}

describe('useReader', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useReaderStore.setState({
      bookId: null,
      bookMeta: null,
      paragraphs: [],
      bookmarks: [],
      notes: [],
      presets: [],
      loading: false,
      error: null,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns initial state when bookId is null', () => {
    const { result } = renderHook(() => useReader(null))
    expect(result.current.loading).toBe(false)
    expect(result.current.book).toBeNull()
    expect(result.current.paragraphs).toEqual([])
  })

  it('loads book content on mount', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1', 'Para 2', 'Para 3', 'Para 4', 'Para 5', 'Para 6']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(booksApi.getById).mockResolvedValue(mockBookDetail)

    const { result } = renderHook(() => useReader('1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.error).toBeNull()
    expect(result.current.paragraphs).toEqual(['Para 1', 'Para 2', 'Para 3', 'Para 4', 'Para 5', 'Para 6'])
    expect(result.current.book).not.toBeNull()
    expect(result.current.book!.totalPages).toBe(2)
    expect(result.current.book!.title).toBe('Book Title')
    expect(result.current.book!.author).toBe('Book Author')
    expect(booksApi.getById).toHaveBeenCalledWith(1)
  })

  it('falls back to empty metadata when book detail fails', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(booksApi.getById).mockRejectedValue(new Error('not found'))

    const { result } = renderHook(() => useReader('1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.book).not.toBeNull()
    expect(result.current.error).toBeNull()
    expect(result.current.book!.title).toBe('')
  })

  it('derives totalPages from backend page boundaries when provided', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    const { booksApi } = await import('@/lib/api/books')
    // 4 paragraphs spread over 3 backend pages (≠ ceil(4/5) heuristic).
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['P1', 'P2', 'P3', 'P4'], [1, 2, 2, 3]),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(booksApi.getById).mockResolvedValue(mockBookDetail)

    const { result } = renderHook(() => useReader('1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.pages).toEqual([1, 2, 2, 3])
    expect(result.current.book!.totalPages).toBe(3)
  })

  it('exposes no pages and uses the heuristic when page data is invalid', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1', 'Para 2'], [1]),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(booksApi.getById).mockResolvedValue(mockBookDetail)

    const { result } = renderHook(() => useReader('1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.pages).toEqual([])
    expect(result.current.book!.totalPages).toBe(1)
  })

  it('sets extracting when content status is EXTRACTING', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue({
      status: 'EXTRACTING',
    })

    const { result } = renderHook(() => useReader('1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.extracting).toBe(true)
    expect(result.current.book).toBeNull()
    expect(result.current.error).toBeNull()
  })

  it('polls content while status is EXTRACTING', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(readerApi.getBookContent)
      .mockResolvedValueOnce({ status: 'EXTRACTING' })
      .mockResolvedValueOnce(readyContent(['Para 1']))
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(booksApi.getById).mockResolvedValue(mockBookDetail)

    const { result } = renderHook(() => useReader('1'))

    // The EXTRACTING poll waits ~2s before re-fetching; advance real time so
    // React's scheduler (MessageChannel) keeps flushing store updates.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 2100))
    })

    expect(readerApi.getBookContent).toHaveBeenCalledTimes(2)
    expect(result.current.extracting).toBe(false)
    expect(result.current.book).not.toBeNull()
    expect(result.current.book!.title).toBe('Book Title')
  }, 15000)

  it('surfaces live extraction progress and eta from EXTRACTING responses (FP-1.4)', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(readerApi.getBookContent)
      .mockResolvedValueOnce({ status: 'EXTRACTING', progress_percent: 42, eta_seconds: 1 })
      .mockResolvedValueOnce(readyContent(['Para 1']))
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(booksApi.getById).mockResolvedValue(mockBookDetail)

    const { result } = renderHook(() => useReader('1'))

    await act(async () => {
      await new Promise((r) => setTimeout(r, 2100))
    })

    expect(result.current.extracting).toBe(false)
    expect(result.current.extractionProgress).toBe(42)
    expect(result.current.extractionEta).toBe(1)
    expect(result.current.book).not.toBeNull()
  }, 15000)

  it('paces the extraction poll off eta_seconds (FP-1.4)', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(readerApi.getBookContent)
      .mockResolvedValueOnce({ status: 'EXTRACTING', progress_percent: 10, eta_seconds: 1 })
      .mockResolvedValueOnce(readyContent(['Para 1']))
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(booksApi.getById).mockResolvedValue(mockBookDetail)

    const { result } = renderHook(() => useReader('1'))

    // Lives progress surfaces as soon as the first EXTRACTING response lands.
    await waitFor(() => expect(result.current.extractionProgress).toBe(10))
    expect(result.current.extractionEta).toBe(1)
    expect(result.current.extracting).toBe(true)

    // eta=1 → the interval clamps to the 2s floor, so no re-fetch before it.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 900))
    })
    expect(vi.mocked(readerApi.getBookContent)).toHaveBeenCalledTimes(1)

    // ...but it does re-fetch after the full 2s floor, then reaches ready.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1400))
    })
    expect(vi.mocked(readerApi.getBookContent)).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(result.current.extracting).toBe(false))
  }, 15000)

  it('sets error on content load failure', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockRejectedValue(new Error('Network error'))

    const { result } = renderHook(() => useReader('1'))

    await waitFor(() => expect(result.current.error).toBe('فشل في تحميل محتوى الكتاب'))
  })

  it('sets error when the content endpoint 400s (FAILED status)', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue({ status: 'FAILED' })

    const { result } = renderHook(() => useReader('1'))

    await waitFor(() => expect(result.current.error).toBe('فشل في تحميل محتوى الكتاب'))
    expect(result.current.paragraphs).toEqual([])
    expect(result.current.loading).toBe(false)
  })

  it('surfaces the integrity-rejection message when content is CONTENT_INVALID', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue({
      status: 'FAILED',
      reason: 'CONTENT_INVALID',
    })

    const { result } = renderHook(() => useReader('1'))

    await waitFor(() =>
      expect(result.current.error).toBe(
        'محتوى الكتاب يبدو تالفًا أو مقطوعًا ولا يمكن عرضه بأمان',
      ),
    )
    expect(result.current.loading).toBe(false)
  })

  it('refuses to render when page numbers are non-monotonic', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['P1', 'P2', 'P3', 'P4'], [1, 2, 1, 3]),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(booksApi.getById).mockResolvedValue(mockBookDetail)

    const { result } = renderHook(() => useReader('1'))

    await waitFor(() => expect(result.current.error).toBe('أرقام صفحات الكتاب غير سليمة'))
    expect(result.current.paragraphs).toEqual([])
    expect(result.current.loading).toBe(false)
  })

  it('sets error for invalid bookId', async () => {
    const { result } = renderHook(() => useReader('abc'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.error).toBe('معرّف كتاب غير صالح')
  })

  it('addBookmark creates bookmark and calls API', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(readerApi.createBookmark).mockResolvedValue({ id: 'bm1', page: 1, label: 'My Bookmark', savedAt: '' })

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.addBookmark('My Bookmark')
    })

    expect(useReaderStore.getState().bookmarks).toHaveLength(1)
    expect(useReaderStore.getState().bookmarks[0].label).toBe('My Bookmark')
    expect(readerApi.createBookmark).toHaveBeenCalledWith(1, { page: 1, label: 'My Bookmark' })
  })

  it('addBookmark reconciles server-assigned id after creation', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(readerApi.createBookmark).mockResolvedValue({ id: 'server-bm', page: 1, label: 'صفحة 1', savedAt: '2026-01-01T00:00:00Z' })

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.addBookmark()
    })

    const bookmarks = useReaderStore.getState().bookmarks
    expect(bookmarks).toHaveLength(1)
    expect(bookmarks[0].id).toBe('server-bm')
    expect(bookmarks[0].label).toBe('صفحة 1')

    await act(async () => {
      await result.current.removeBookmark('server-bm')
    })
    expect(readerApi.deleteBookmark).toHaveBeenCalledWith(1, 'server-bm')
  })

  it('addBookmark falls back to a page label when none provided', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(readerApi.createBookmark).mockResolvedValue({ id: 'bm1', page: 1, label: 'صفحة 1', savedAt: '' })

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.addBookmark()
    })

    expect(readerApi.createBookmark).toHaveBeenCalledWith(1, { page: 1, label: 'صفحة 1' })
  })

  it('addBookmark rolls back optimistic update when API fails', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(readerApi.createBookmark).mockRejectedValue(new Error('offline'))

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await expect(
      act(async () => {
        await result.current.addBookmark()
      }),
    ).rejects.toThrow('offline')

    expect(useReaderStore.getState().bookmarks).toHaveLength(0)
  })

  it('removeBookmark restores bookmark when API fails', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([{ id: 'bm1', page: 1, label: 'Test', savedAt: '' }])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(readerApi.deleteBookmark).mockRejectedValue(new Error('offline'))

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await expect(
      act(async () => {
        await result.current.removeBookmark('bm1')
      }),
    ).rejects.toThrow('offline')

    expect(useReaderStore.getState().bookmarks).toHaveLength(1)
    expect(useReaderStore.getState().bookmarks[0].id).toBe('bm1')
  })

  it('removeBookmark removes bookmark and calls API', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([{ id: 'bm1', page: 1, label: 'Test', savedAt: '' }])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(readerApi.deleteBookmark).mockResolvedValue(undefined)

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(useReaderStore.getState().bookmarks).toHaveLength(1)
    await act(async () => {
      await result.current.removeBookmark('bm1')
    })

    expect(useReaderStore.getState().bookmarks).toHaveLength(0)
    expect(readerApi.deleteBookmark).toHaveBeenCalledWith(1, 'bm1')
  })

  it('addNote creates note and calls API', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(readerApi.createNote).mockResolvedValue({ id: 'n1', page: 1, quote: 'Quote', note: 'My note', color: '#1D4ED8', createdAt: '' })

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.addNote({ quote: 'Quote', note: 'My note', color: '#1D4ED8' })
    })

    expect(useReaderStore.getState().notes).toHaveLength(1)
    expect(readerApi.createNote).toHaveBeenCalledWith(1, { page: 1, quote: 'Quote', note: 'My note', color: '#1D4ED8' })
  })

  it('addNote reconciles server-assigned id after creation', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(readerApi.createNote).mockResolvedValue({ id: 'server-n1', page: 1, quote: 'Quote', color: '#f59e0b', createdAt: '2026-01-01T00:00:00Z' })

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.addHighlight('Quote')
    })

    const notes = useReaderStore.getState().notes
    expect(notes).toHaveLength(1)
    expect(notes[0].id).toBe('server-n1')
    expect(notes[0].color).toBe('#f59e0b')

    await act(async () => {
      await result.current.removeNote('server-n1')
    })
    expect(readerApi.deleteNote).toHaveBeenCalledWith(1, 'server-n1')
  })

  it('addNote rolls back optimistic update when API fails', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])
    vi.mocked(readerApi.createNote).mockRejectedValue(new Error('offline'))

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await expect(
      act(async () => {
        await result.current.addNote({ quote: 'Quote' })
      }),
    ).rejects.toThrow('offline')

    expect(useReaderStore.getState().notes).toHaveLength(0)
  })

  it('removeNote restores note when API fails', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([{ id: 'n1', page: 1, quote: 'Q', note: 'N', color: 'yellow', createdAt: '' }])
    vi.mocked(readerApi.deleteNote).mockRejectedValue(new Error('offline'))

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await expect(
      act(async () => {
        await result.current.removeNote('n1')
      }),
    ).rejects.toThrow('offline')

    expect(useReaderStore.getState().notes).toHaveLength(1)
    expect(useReaderStore.getState().notes[0].id).toBe('n1')
  })

  it('clears stale bookmarks and notes when server returns empty lists', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    useReaderStore.setState({
      bookmarks: [{ id: 'stale-bm', page: 9, label: 'Stale', savedAt: '' }],
      notes: [{ id: 'stale-n', page: 9, quote: 'Stale', color: '#000000', createdAt: '' }],
    })
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([])

    renderHook(() => useReader('2'))
    await waitFor(() => expect(useReaderStore.getState().loading).toBe(false))

    expect(useReaderStore.getState().bookmarks).toHaveLength(0)
    expect(useReaderStore.getState().notes).toHaveLength(0)
  })

  it('removeNote removes note and calls API', async () => {
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(
      readyContent(['Para 1']),
    )
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([{ id: 'n1', page: 1, quote: 'Q', note: 'N', color: 'yellow', createdAt: '' }])
    vi.mocked(readerApi.deleteNote).mockResolvedValue(undefined)

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(useReaderStore.getState().notes).toHaveLength(1)
    await act(async () => {
      await result.current.removeNote('n1')
    })

    expect(useReaderStore.getState().notes).toHaveLength(0)
    expect(readerApi.deleteNote).toHaveBeenCalledWith(1, 'n1')
  })

  it('goToPage clamps page and saves position', () => {
    const { result } = renderHook(() => useReader('1'))
    useReaderStore.setState({
      bookMeta: { title: '', author: '', currentPage: 1, totalPages: 10 },
    })

    act(() => result.current.goToPage(5))
    expect(useReaderStore.getState().bookMeta?.currentPage).toBe(5)

    act(() => result.current.goToPage(100))
    expect(useReaderStore.getState().bookMeta?.currentPage).toBe(10)

    act(() => result.current.goToPage(0))
    expect(useReaderStore.getState().bookMeta?.currentPage).toBe(1)
  })
})

describe('useReader highlights with anchors', () => {
  const ANCHORS_KEY = 'bayan_reader_anchors_1'
  const anchor = { paragraph_index: 2, start_offset: 3, end_offset: 10 }

  function setupContentMocks() {
    return Promise.all([import('@/lib/api/reader'), import('@/lib/api/books')]).then(
      ([{ readerApi }, { booksApi }]) => {
        vi.mocked(readerApi.getBookContent).mockResolvedValue(
          readyContent(['Para 1', 'Para 2', 'Para 3']),
        )
        vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
        vi.mocked(readerApi.getNotes).mockResolvedValue([])
        vi.mocked(booksApi.getById).mockResolvedValue({ data: { title: 'T', author: 'A' } })
        return readerApi
      },
    )
  }

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    useReaderStore.setState({
      bookId: null,
      bookMeta: null,
      paragraphs: [],
      bookmarks: [],
      notes: [],
      presets: [],
      loading: false,
      error: null,
    })
  })

  it('addHighlight stores the anchor in the note and sends it to the API', async () => {
    const readerApi = await setupContentMocks()
    vi.mocked(readerApi.createNote).mockResolvedValue({ id: 'srv-hl', page: 1, quote: 'Quote', color: '#f59e0b', createdAt: '' })

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.addHighlight('Quote', anchor)
    })

    const notes = useReaderStore.getState().notes
    expect(notes).toHaveLength(1)
    expect(notes[0].anchor).toEqual(anchor)
    expect(readerApi.createNote).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ quote: 'Quote', anchor }),
    )
    const cached = JSON.parse(localStorage.getItem(ANCHORS_KEY)!)
    expect(cached['srv-hl']).toEqual(anchor)
  })

  it('addHighlight re-keys the local anchor when the server assigns a new id', async () => {
    const readerApi = await setupContentMocks()
    vi.mocked(readerApi.createNote).mockImplementation(async (_id, data) => ({
      id: 'server-id',
      page: data.page,
      quote: data.quote,
      color: data.color,
      createdAt: '',
    }))

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.addHighlight('Quote', anchor)
    })

    const cached = JSON.parse(localStorage.getItem(ANCHORS_KEY)!)
    expect(cached['server-id']).toEqual(anchor)
    expect(Object.keys(cached)).toHaveLength(1)

    const notes = useReaderStore.getState().notes
    expect(notes[0].anchor).toEqual(anchor)
  })

  it('addHighlight without anchor sends no anchor field', async () => {
    const readerApi = await setupContentMocks()
    vi.mocked(readerApi.createNote).mockResolvedValue({ id: 'srv-hl', page: 1, quote: 'Q', color: '#f59e0b', createdAt: '' })

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.addHighlight('Q')
    })

    expect(readerApi.createNote).toHaveBeenCalledWith(
      1,
      expect.not.objectContaining({ anchor: expect.anything() }),
    )
    expect(localStorage.getItem(ANCHORS_KEY)).toBeNull()
  })

  it('addHighlight rolls back the note and the cached anchor on failure', async () => {
    const readerApi = await setupContentMocks()
    vi.mocked(readerApi.createNote).mockRejectedValue(new Error('offline'))

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await expect(
      act(async () => {
        await result.current.addHighlight('Quote', anchor)
      }),
    ).rejects.toThrow('offline')

    expect(useReaderStore.getState().notes).toHaveLength(0)
    expect(localStorage.getItem(ANCHORS_KEY)).toBe('{}')
  })

  it('merges locally cached anchors into server notes that lack them', async () => {
    localStorage.setItem(ANCHORS_KEY, JSON.stringify({ srv1: anchor }))
    const { readerApi } = await import('@/lib/api/reader')
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(readerApi.getBookContent).mockResolvedValue(readyContent(['Para 1']))
    vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
    vi.mocked(readerApi.getNotes).mockResolvedValue([
      { id: 'srv1', page: 1, quote: 'Q', color: '#f59e0b', createdAt: '' },
    ])
    vi.mocked(booksApi.getById).mockResolvedValue({ data: { title: 'T', author: 'A' } })

    renderHook(() => useReader('1'))
    await waitFor(() => expect(useReaderStore.getState().loading).toBe(false))

    const notes = useReaderStore.getState().notes
    expect(notes[0].anchor).toEqual(anchor)
  })

  it('removeNote prunes the cached anchor', async () => {
    localStorage.setItem(ANCHORS_KEY, JSON.stringify({ n1: anchor }))
    const readerApi = await setupContentMocks()
    vi.mocked(readerApi.getNotes).mockResolvedValue([{ id: 'n1', page: 1, quote: 'Q', color: '#f59e0b', createdAt: '' }])
    vi.mocked(readerApi.deleteNote).mockResolvedValue(undefined)

    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.removeNote('n1')
    })

    expect(localStorage.getItem(ANCHORS_KEY)).toBe('{}')
  })

  it('updateNoteColor applies the new color optimistically and persists via the backend', async () => {
    const readerApi = await setupContentMocks()
    vi.mocked(readerApi.getNotes).mockResolvedValue([{ id: 'n1', page: 1, quote: 'Q', color: '#f59e0b', createdAt: '' }])
    vi.mocked(readerApi.updateNote).mockResolvedValue({ id: 'n1', page: 1, quote: 'Q', color: '#22c55e', createdAt: '' })
    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.updateNoteColor('n1', '#22c55e')
    })

    expect(readerApi.updateNote).toHaveBeenCalledWith(1, 'n1', { color: '#22c55e' })
    expect(useReaderStore.getState().notes[0].color).toBe('#22c55e')
  })

  it('updateNoteColor rolls back the local colour when the backend update fails', async () => {
    const readerApi = await setupContentMocks()
    vi.mocked(readerApi.getNotes).mockResolvedValue([{ id: 'n1', page: 1, quote: 'Q', color: '#f59e0b', createdAt: '' }])
    vi.mocked(readerApi.updateNote).mockRejectedValue(new Error('offline'))
    const { result } = renderHook(() => useReader('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await expect(result.current.updateNoteColor('n1', '#22c55e')).rejects.toThrow('offline')

    expect(useReaderStore.getState().notes[0].color).toBe('#f59e0b')
  })
})

describe('extractionDelayMs (FP-1.4)', () => {
  it('paces off eta_seconds, clamped to the [2s, 30s] window', () => {
    expect(extractionDelayMs({ eta_seconds: 4 }, 1)).toBe(2000)
    expect(extractionDelayMs({ eta_seconds: 1 }, 1)).toBe(2000)
    expect(extractionDelayMs({ eta_seconds: 60 }, 3)).toBe(30000)
    expect(extractionDelayMs({ eta_seconds: 120 }, 1)).toBe(30000)
  })

  it('falls back to the 2s → 30s exponential backoff when no ETA is given', () => {
    expect(extractionDelayMs({}, 1)).toBe(2000)
    expect(extractionDelayMs({}, 2)).toBe(4000)
    expect(extractionDelayMs({}, 3)).toBe(8000)
    expect(extractionDelayMs({}, 8)).toBe(30000)
    expect(extractionDelayMs({ eta_seconds: 0 }, 1)).toBe(2000)
    expect(extractionDelayMs({ eta_seconds: Number.NaN }, 1)).toBe(2000)
    expect(extractionDelayMs({ eta_seconds: -3 }, 1)).toBe(2000)
  })
})
