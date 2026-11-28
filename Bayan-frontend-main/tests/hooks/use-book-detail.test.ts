import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useBookDetail } from '@/lib/hooks/use-book-detail'

vi.mock('@/lib/api/books', () => ({
  booksApi: {
    getById: vi.fn(),
    search: vi.fn(),
    getDownloadUrl: vi.fn(),
  },
}))

vi.mock('@/lib/api/library', () => ({
  libraryApi: {
    getSavedBooks: vi.fn(),
    saveBook: vi.fn(),
    unsaveBook: vi.fn(),
  },
}))

vi.mock('@/lib/api/reviews', () => ({
  reviewsApi: {
    getByBookId: vi.fn(),
  },
}))

vi.mock('@/lib/api/reader', () => ({
  readerApi: {
    getBookContent: vi.fn().mockResolvedValue({
      status: 'ready',
      book_id: 1,
      language: 'ar',
      chapters: [],
      paragraphs: [],
      total_paragraphs: 0,
      extraction: { engine: 'test', quality: 'high' },
    }),
  },
}))

describe('useBookDetail', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    // R5-01: the hook holds its first fetch until the session is resolved, so
    // the access token exists before GET /books/{id} goes out (anonymous, that
    // endpoint is tenant-scoped and 404s). Tests must supply that precondition;
    // the real value is set by AuthInit on mount.
    const { useAuthStore } = await import('@/lib/stores/auth-store')
    useAuthStore.setState({ isInitialized: true, isAuthenticated: true })
  })

  const mockBook = {
    id: 1,
    title: 'Test Book',
    author: 'Test Author',
    category_name: 'Fiction',
    pub_year: 2024,
    file_url: '/books/test.pdf',
    file_size_mb: 5,
    description: 'A great book about testing',
    tags: ['test'],
    category_id: 1,
    views: 100,
    downloads: 10,
  }

  it('returns loading state initially', () => {
    const { result } = renderHook(() => useBookDetail('1'))
    expect(result.current.loading).toBe(true)
    expect(result.current.book).toBeNull()
    expect(result.current.error).toBeNull()
  })

  it('waits for the session before fetching, then fetches once it resolves', async () => {
    const { useAuthStore } = await import('@/lib/stores/auth-store')
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(booksApi.getById).mockResolvedValue({ data: mockBook } as any)
    vi.mocked(booksApi.search).mockResolvedValue({ data: { results: [], total: 0, page: 1, page_size: 20, has_next: false, from_scraper: false } } as any)
    const { libraryApi } = await import('@/lib/api/library')
    vi.mocked(libraryApi.getSavedBooks).mockResolvedValue([])
    const { reviewsApi } = await import('@/lib/api/reviews')
    vi.mocked(reviewsApi.getByBookId).mockResolvedValue([])

    // Regression guard for R5-01: with no access token yet, GET /books/{id}
    // went out anonymous and 404'd (it is tenant-scoped), leaving the page on
    // a permanent "Not Found" that the 401-only refresh interceptor could not
    // repair.
    useAuthStore.setState({ isInitialized: false, isAuthenticated: false })
    const { result, rerender } = renderHook(() => useBookDetail('1'))
    await new Promise((r) => setTimeout(r, 20))
    expect(booksApi.getById).not.toHaveBeenCalled()
    expect(result.current.error).toBeNull()

    useAuthStore.setState({ isInitialized: true, isAuthenticated: true })
    await act(async () => { rerender() })
    await waitFor(() => expect(booksApi.getById).toHaveBeenCalledWith(1))
    await waitFor(() => expect(result.current.book?.title).toBe('Test Book'))
  })

  it('loads book detail on mount', async () => {
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(booksApi.getById).mockResolvedValue({ data: mockBook } as any)
    vi.mocked(booksApi.search).mockResolvedValue({ data: { results: [], total: 0, page: 1, page_size: 20, has_next: false, from_scraper: false } } as any)
    const { libraryApi } = await import('@/lib/api/library')
    vi.mocked(libraryApi.getSavedBooks).mockResolvedValue([])
    const { reviewsApi } = await import('@/lib/api/reviews')
    vi.mocked(reviewsApi.getByBookId).mockResolvedValue([])

    const { result } = renderHook(() => useBookDetail('1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.book).not.toBeNull()
    expect(result.current.book!.title).toBe('Test Book')
    expect(result.current.book!.author).toBe('Test Author')
    expect(result.current.error).toBeNull()
  })

  it('loads similar books', async () => {
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(booksApi.getById).mockResolvedValue({ data: mockBook } as any)
    vi.mocked(booksApi.search).mockResolvedValue({
      data: {
        results: [{ id: 2, title: 'Similar Book', author: 'Author 2', category_name: 'Fiction', pub_year: 2023, file_url: '', file_size_mb: 3, description: '', tags: [], category_id: 1, views: 50, downloads: 5 }],
        total: 1, page: 1, page_size: 5, has_next: false, from_scraper: false,
      },
    } as any)
    const { libraryApi } = await import('@/lib/api/library')
    vi.mocked(libraryApi.getSavedBooks).mockResolvedValue([])
    const { reviewsApi } = await import('@/lib/api/reviews')
    vi.mocked(reviewsApi.getByBookId).mockResolvedValue([])

    const { result } = renderHook(() => useBookDetail('1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.similarBooks).toHaveLength(1)
    expect(result.current.similarBooks[0].title).toBe('Similar Book')
  })

  it('sets error on fetch failure', async () => {
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(booksApi.getById).mockRejectedValue(new Error('Not found'))

    const { result } = renderHook(() => useBookDetail('1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.error).toBe('Not found')
    expect(result.current.book).toBeNull()
  })

  it('toggleSave toggles saved state', async () => {
    const { libraryApi } = await import('@/lib/api/library')
    vi.mocked(libraryApi.getSavedBooks).mockResolvedValue([])
    vi.mocked(libraryApi.saveBook).mockResolvedValue(undefined)
    vi.mocked(libraryApi.unsaveBook).mockResolvedValue(undefined)
    const { reviewsApi } = await import('@/lib/api/reviews')
    vi.mocked(reviewsApi.getByBookId).mockResolvedValue([])

    const { result } = renderHook(() => useBookDetail('1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.saved).toBe(false)
    await act(async () => { await result.current.toggleSave() })
    expect(result.current.saved).toBe(true)
    await act(async () => { await result.current.toggleSave() })
    expect(result.current.saved).toBe(false)
  })

  it('handleDownload downloads the file via X-Download-Token header (L-3)', async () => {
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(booksApi.getById).mockResolvedValue({ data: mockBook } as any)
    vi.mocked(booksApi.search).mockResolvedValue({ data: { results: [], total: 0, page: 1, page_size: 20, has_next: false, from_scraper: false } } as any)
    vi.mocked(booksApi.getDownloadUrl).mockResolvedValue({ data: { download_url: 'https://example.com/book.pdf', token: 'signed-token', expires_in: 300 } } as any)
    const { libraryApi } = await import('@/lib/api/library')
    vi.mocked(libraryApi.getSavedBooks).mockResolvedValue([])
    const { reviewsApi } = await import('@/lib/api/reviews')
    vi.mocked(reviewsApi.getByBookId).mockResolvedValue([])

    const apiClient = (await import('@/lib/api/client')).default
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: new Blob(['fake']) } as any)
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
    const createObjectURL = vi.fn(() => 'blob:test')
    const revokeObjectURL = vi.fn()
    URL.createObjectURL = createObjectURL as any
    URL.revokeObjectURL = revokeObjectURL as any
    const anchorClick = vi.fn()
    HTMLAnchorElement.prototype.click = anchorClick as any

    const { result } = renderHook(() => useBookDetail('1'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.handleDownload()
    })

    expect(result.current.downloadUrl).toBe('https://example.com/book.pdf')
    expect(getSpy).toHaveBeenCalledWith('https://example.com/book.pdf', {
      responseType: 'blob',
      headers: { 'X-Download-Token': 'signed-token' },
    })
    // The token never reaches the URL — no window.open navigation occurs.
    expect(openSpy).not.toHaveBeenCalled()

    openSpy.mockRestore()
    getSpy.mockRestore()
  })

  it('handles invalid bookId gracefully', async () => {
    const { result } = renderHook(() => useBookDetail('invalid'))

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.book).toBeNull()
    expect(result.current.error).toBeNull()
  })

  it('does not mark a book downloaded while content is still EXTRACTING (2.1a)', async () => {
    const { booksApi } = await import('@/lib/api/books')
    vi.mocked(booksApi.getById).mockResolvedValue({ data: mockBook } as any)
    vi.mocked(booksApi.search).mockResolvedValue({ data: { results: [], total: 0, page: 1, page_size: 20, has_next: false, from_scraper: false } } as any)
    const { libraryApi } = await import('@/lib/api/library')
    vi.mocked(libraryApi.getSavedBooks).mockResolvedValue([])
    const { reviewsApi } = await import('@/lib/api/reviews')
    vi.mocked(reviewsApi.getByBookId).mockResolvedValue([])

    // Backend reports extraction still in progress — content must not be
    // considered downloaded, otherwise a "downloaded" book has nothing offline.
    const { readerApi } = await import('@/lib/api/reader')
    vi.mocked(readerApi.getBookContent).mockResolvedValue({ status: 'EXTRACTING' } as any)

    const db = await import('@/lib/db/indexed-db')
    const markDownloaded = vi.spyOn(db, 'markDownloaded').mockResolvedValue(undefined)
    const saveDownloadedContent = vi.spyOn(db, 'saveDownloadedContent').mockResolvedValue(undefined)

    const { result } = renderHook(() => useBookDetail('1'))
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => { await result.current.handleDownload() })

    // No content saved to IndexedDB → the book must NOT be flagged downloaded.
    expect(markDownloaded).not.toHaveBeenCalled()
    expect(saveDownloadedContent).not.toHaveBeenCalled()
  })
})
