import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useLibrary } from '@/lib/hooks/use-library'
import { useLibraryStore } from '@/lib/stores/library-store'

const mockBook = { id: 'b1', title: 'كتاب', author: 'كاتب', cover: '/c1.jpg', rating: 4, addedAt: '2024-01-01' }
const mockCol = { id: 'c1', name: 'مجموعة', description: 'وصف', covers: [], bookCount: 0, books: [] }

vi.mock('@/lib/api/library', () => ({
  libraryApi: {
    getSavedBooks: vi.fn(),
    getCollections: vi.fn(),
    saveBook: vi.fn(),
    unsaveBook: vi.fn(),
    createCollection: vi.fn(),
    updateCollection: vi.fn(),
    deleteCollection: vi.fn(),
    addBookToCollection: vi.fn(),
    removeBookFromCollection: vi.fn(),
  },
}))

vi.mock('@/lib/db/indexed-db', () => ({
  saveBook: vi.fn(),
  getAllSavedBooks: vi.fn(),
  unsaveBook: vi.fn(),
  markDownloaded: vi.fn(),
  getDownloadedBooks: vi.fn(),
  getRecentBooks: vi.fn(),
  saveCollection: vi.fn(),
  getAllCollections: vi.fn(),
  deleteCollection: vi.fn(),
  getCollectionBooks: vi.fn(),
  addBookToCollection: vi.fn(),
  removeBookFromCollection: vi.fn(),
}))

describe('useLibrary', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    useLibraryStore.setState({
      books: [], collections: [], activeTab: 'saved', view: 'grid',
      sort: 'recent', search: '', loading: true, initialized: false,
    })
    const { libraryApi } = await import('@/lib/api/library')
    const db = await import('@/lib/db/indexed-db')
    vi.mocked(libraryApi.getSavedBooks).mockResolvedValue([])
    vi.mocked(libraryApi.getCollections).mockResolvedValue([])
    vi.mocked(db.getAllSavedBooks).mockResolvedValue([])
    vi.mocked(db.getAllCollections).mockResolvedValue([])
    vi.mocked(db.getDownloadedBooks).mockResolvedValue([])
    vi.mocked(db.getRecentBooks).mockResolvedValue([])
  })

  it('returns initial state', () => {
    const { result } = renderHook(() => useLibrary())
    expect(result.current.books).toEqual([])
    expect(result.current.loading).toBe(true)
    expect(result.current.collections).toEqual([])
  })

  it('toggleSave adds book when not saved', async () => {
    const { libraryApi } = await import('@/lib/api/library')
    const db = await import('@/lib/db/indexed-db')

    useLibraryStore.setState({ initialized: true })

    const { result } = renderHook(() => useLibrary())
    await act(async () => { await result.current.toggleSave(mockBook as never) })

    expect(useLibraryStore.getState().books).toHaveLength(1)
    expect(libraryApi.saveBook).toHaveBeenCalledWith('b1')
    expect(db.saveBook).toHaveBeenCalledWith(mockBook)
  })

  it('toggleSave removes book when already saved', async () => {
    const { libraryApi } = await import('@/lib/api/library')
    const db = await import('@/lib/db/indexed-db')

    useLibraryStore.setState({ initialized: true, books: [mockBook as never] })

    const { result } = renderHook(() => useLibrary())
    await act(async () => { await result.current.toggleSave(mockBook as never) })

    expect(useLibraryStore.getState().books).toHaveLength(0)
    expect(libraryApi.unsaveBook).toHaveBeenCalledWith('b1')
    expect(db.unsaveBook).toHaveBeenCalledWith('b1')
  })

  it('markDownloaded updates book', async () => {
    const db = await import('@/lib/db/indexed-db')

    useLibraryStore.setState({ initialized: true, books: [mockBook as never] })

    const { result } = renderHook(() => useLibrary())
    await act(async () => { await result.current.markDownloaded(mockBook as never) })

    expect(useLibraryStore.getState().books[0].downloaded).toBe(true)
    expect(db.markDownloaded).toHaveBeenCalledWith(mockBook)
  })

  it('hydrates downloaded flag from IndexedDB on load', async () => {
    const { libraryApi } = await import('@/lib/api/library')
    const db = await import('@/lib/db/indexed-db')

    vi.mocked(libraryApi.getSavedBooks).mockResolvedValue([{ ...mockBook, downloaded: false }] as never[])
    vi.mocked(db.getDownloadedBooks).mockResolvedValue([mockBook] as never[])

    const { result } = renderHook(() => useLibrary())
    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.allBooks[0].downloaded).toBe(true)
  })

  it('downloaded tab shows downloaded-only books from IndexedDB', async () => {
    const { libraryApi } = await import('@/lib/api/library')
    const db = await import('@/lib/db/indexed-db')

    const dlOnly = { ...mockBook, id: 'dl-1', title: 'محمل فقط' }
    vi.mocked(libraryApi.getSavedBooks).mockResolvedValue([mockBook] as never[])
    vi.mocked(db.getDownloadedBooks).mockResolvedValue([dlOnly] as never[])

    const { result } = renderHook(() => useLibrary())
    await waitFor(() => expect(result.current.loading).toBe(false))

    act(() => result.current.setActiveTab('downloaded'))
    expect(result.current.books).toHaveLength(1)
    expect(result.current.books[0].id).toBe('dl-1')
  })

  it('downloaded tab does not duplicate books that are saved and downloaded', async () => {
    const { libraryApi } = await import('@/lib/api/library')
    const db = await import('@/lib/db/indexed-db')

    vi.mocked(libraryApi.getSavedBooks).mockResolvedValue([{ ...mockBook, id: 'b1' }] as never[])
    vi.mocked(db.getDownloadedBooks).mockResolvedValue([{ ...mockBook, id: 'b1' }] as never[])

    const { result } = renderHook(() => useLibrary())
    await waitFor(() => expect(result.current.loading).toBe(false))

    act(() => result.current.setActiveTab('downloaded'))
    expect(result.current.books).toHaveLength(1)
  })

  it('recent tab shows recently viewed books from IndexedDB instead of a fake list (T3.3)', async () => {
    const db = await import('@/lib/db/indexed-db')
    const recent = { ...mockBook, id: 'r-1', title: 'شوهد مؤخرًا', addedAt: '2026-01-02T00:00:00Z' }
    vi.mocked(db.getRecentBooks).mockResolvedValue([recent] as never[])

    const { result } = renderHook(() => useLibrary())
    await waitFor(() => expect(result.current.loading).toBe(false))

    act(() => result.current.setActiveTab('recent'))
    expect(result.current.books).toHaveLength(1)
    expect(result.current.books[0].id).toBe('r-1')
    expect(db.getRecentBooks).toHaveBeenCalled()
  })

  it('offers only real tabs — the fabricated History tab is gone (T3.3)', () => {
    renderHook(() => useLibrary())
    expect(useLibraryStore.getState().tabs.map((tab) => tab.id)).toEqual([
      'saved',
      'downloaded',
      'recent',
    ])
  })

  it('markDownloaded tracks downloaded-only book in downloaded tab', async () => {
    const db = await import('@/lib/db/indexed-db')

    useLibraryStore.setState({ initialized: true, books: [] })

    const { result } = renderHook(() => useLibrary())
    await waitFor(() => expect(result.current.loading).toBe(false))
    await act(async () => { await result.current.markDownloaded({ ...mockBook, id: 'dl-2' } as never) })
    act(() => result.current.setActiveTab('downloaded'))

    expect(result.current.books).toHaveLength(1)
    expect(result.current.books[0].id).toBe('dl-2')
    expect(result.current.books[0].downloaded).toBe(true)
    expect(db.markDownloaded).toHaveBeenCalled()
  })

  it('createCollection creates and saves', async () => {
    const { libraryApi } = await import('@/lib/api/library')
    const db = await import('@/lib/db/indexed-db')
    vi.mocked(libraryApi.createCollection).mockResolvedValue({ id: 'new', name: 'جديد', books: [] } as any)

    useLibraryStore.setState({ initialized: true })

    const { result } = renderHook(() => useLibrary())
    let col: unknown
    await act(async () => { col = await result.current.createCollection('جديد') })

    expect(useLibraryStore.getState().collections).toHaveLength(1)
    expect(db.saveCollection).toHaveBeenCalled()
    expect(libraryApi.createCollection).toHaveBeenCalledWith({ name: 'جديد', description: undefined })
    expect((col as { name: string }).name).toBe('جديد')
  })

  it('updateCollection updates and saves', async () => {
    const { libraryApi } = await import('@/lib/api/library')
    const db = await import('@/lib/db/indexed-db')

    useLibraryStore.setState({ initialized: true, collections: [mockCol as never] })

    const { result } = renderHook(() => useLibrary())
    await act(async () => { await result.current.updateCollection('c1', { name: 'محدث' }) })

    expect(useLibraryStore.getState().collections[0].name).toBe('محدث')
    expect(db.saveCollection).toHaveBeenCalled()
    expect(libraryApi.updateCollection).toHaveBeenCalledWith('c1', { name: 'محدث' })
  })

  it('deleteCollection removes and calls API', async () => {
    const { libraryApi } = await import('@/lib/api/library')
    const db = await import('@/lib/db/indexed-db')

    useLibraryStore.setState({ initialized: true, collections: [mockCol as never] })

    const { result } = renderHook(() => useLibrary())
    await act(async () => { await result.current.deleteCollection('c1') })

    expect(useLibraryStore.getState().collections).toHaveLength(0)
    expect(db.deleteCollection).toHaveBeenCalledWith('c1')
    expect(libraryApi.deleteCollection).toHaveBeenCalledWith('c1')
  })

  it('addBookToCollection adds book', async () => {
    const { libraryApi } = await import('@/lib/api/library')
    const db = await import('@/lib/db/indexed-db')

    useLibraryStore.setState({ initialized: true, collections: [mockCol as never] })

    const { result } = renderHook(() => useLibrary())
    await act(async () => { await result.current.addBookToCollection('c1', mockBook as never) })

    expect(useLibraryStore.getState().collections[0].bookCount).toBe(1)
    expect(db.addBookToCollection).toHaveBeenCalledWith('c1', 'b1')
    expect(libraryApi.addBookToCollection).toHaveBeenCalledWith('c1', 'b1')
  })

  it('removeBookFromCollection removes book', async () => {
    const { libraryApi } = await import('@/lib/api/library')
    const db = await import('@/lib/db/indexed-db')

    useLibraryStore.setState({
      initialized: true,
      collections: [{ ...mockCol, bookCount: 1, books: [mockBook as never] } as never],
    })

    const { result } = renderHook(() => useLibrary())
    await act(async () => { await result.current.removeBookFromCollection('c1', 'b1') })

    expect(db.removeBookFromCollection).toHaveBeenCalledWith('c1', 'b1')
    expect(libraryApi.removeBookFromCollection).toHaveBeenCalledWith('c1', 'b1')
  })

  it('search filters books', () => {
    const books = [
      { ...mockBook, title: 'الذكاء الاصطناعي' },
      { ...mockBook, id: 'b2', title: 'برمجة الحاسوب' },
    ] as never[]

    useLibraryStore.setState({ initialized: true, books, search: 'ذكاء' })

    const { result } = renderHook(() => useLibrary())
    expect(result.current.books).toHaveLength(1)
    expect(result.current.books[0].title).toBe('الذكاء الاصطناعي')
  })

  it('setActiveTab changes tab', () => {
    useLibraryStore.setState({ initialized: true })
    const { result } = renderHook(() => useLibrary())
    result.current.setActiveTab('downloaded')
    expect(useLibraryStore.getState().activeTab).toBe('downloaded')
  })

  it('sort by title orders alphabetically', () => {
    const books = [
      { ...mockBook, id: 'b2', title: 'برمجة' },
      { ...mockBook, id: 'b1', title: 'أساسيات' },
    ] as never[]
    useLibraryStore.setState({ initialized: true, books, sort: 'title' })
    const { result } = renderHook(() => useLibrary())
    expect(result.current.books[0].title).toBe('أساسيات')
    expect(result.current.books[1].title).toBe('برمجة')
  })

  it('sort by author orders alphabetically', () => {
    const books = [
      { ...mockBook, id: 'b2', author: 'زيد' },
      { ...mockBook, id: 'b1', author: 'أحمد' },
    ] as never[]
    useLibraryStore.setState({ initialized: true, books, sort: 'author' })
    const { result } = renderHook(() => useLibrary())
    expect(result.current.books[0].author).toBe('أحمد')
    expect(result.current.books[1].author).toBe('زيد')
  })

  it('sort by rating orders descending', () => {
    const books = [
      { ...mockBook, id: 'b2', rating: 2 },
      { ...mockBook, id: 'b1', rating: 5 },
    ] as never[]
    useLibraryStore.setState({ initialized: true, books, sort: 'rating' })
    const { result } = renderHook(() => useLibrary())
    expect(result.current.books[0].rating).toBe(5)
    expect(result.current.books[1].rating).toBe(2)
  })

  it('filter by downloaded tab shows only downloaded books', () => {
    const books = [
      { ...mockBook, id: 'b1', downloaded: true },
      { ...mockBook, id: 'b2', downloaded: false },
    ] as never[]
    useLibraryStore.setState({ initialized: true, books, activeTab: 'downloaded' })
    const { result } = renderHook(() => useLibrary())
    expect(result.current.books).toHaveLength(1)
    expect(result.current.books[0].id).toBe('b1')
  })

  it('recent tab sorts IndexedDB recently-viewed books by date (T3.3)', async () => {
    const db = await import('@/lib/db/indexed-db')
    vi.mocked(db.getRecentBooks).mockResolvedValue([
      { ...mockBook, id: 'b1', addedAt: '2024-01-01' },
      { ...mockBook, id: 'b2', addedAt: '2024-06-01' },
    ] as never[])

    useLibraryStore.setState({ initialized: true, activeTab: 'recent' })
    const { result } = renderHook(() => useLibrary())
    await waitFor(() => expect(result.current.books[0]?.id).toBe('b2'))
    expect(result.current.books[1].id).toBe('b1')
  })

  it('search matches category', () => {
    const books = [
      { ...mockBook, id: 'b1', category: 'علوم الحاسوب' },
      { ...mockBook, id: 'b2', category: 'أدب' },
    ] as never[]
    useLibraryStore.setState({ initialized: true, books, search: 'علوم' })
    const { result } = renderHook(() => useLibrary())
    expect(result.current.books).toHaveLength(1)
    expect(result.current.books[0].id).toBe('b1')
  })

  it('search returns all when query is empty', () => {
    const books = [{ ...mockBook, id: 'b1' }, { ...mockBook, id: 'b2' }] as never[]
    useLibraryStore.setState({ initialized: true, books, search: '' })
    const { result } = renderHook(() => useLibrary())
    expect(result.current.books).toHaveLength(2)
  })

  it('deleteCollection handles missing collection gracefully', async () => {
    useLibraryStore.setState({ initialized: true, collections: [] })
    const { result } = renderHook(() => useLibrary())

    await act(async () => {
      await result.current.deleteCollection('nonexistent')
    })

    expect(useLibraryStore.getState().collections).toHaveLength(0)
  })

  describe('initial load effect', () => {
    it('loads books and collections from API on mount', async () => {
      const { libraryApi } = await import('@/lib/api/library')
      const db = await import('@/lib/db/indexed-db')

      const apiBooks = [{ ...mockBook, id: 'api-b1' }]
      const apiCols = [{ ...mockCol, id: 'api-c1' }]
      vi.mocked(libraryApi.getSavedBooks).mockResolvedValue(apiBooks as never[])
      vi.mocked(libraryApi.getCollections).mockResolvedValue(apiCols as never[])

      const { result } = renderHook(() => useLibrary())
      await waitFor(() => expect(result.current.loading).toBe(false))

      expect(result.current.allBooks).toHaveLength(1)
      expect(result.current.allBooks[0].id).toBe('api-b1')
      expect(result.current.collections).toHaveLength(1)
      expect(db.saveBook).toHaveBeenCalledWith({ ...apiBooks[0], downloaded: false })
      expect(db.saveCollection).toHaveBeenCalled()
    })

    it('falls back to local books when API returns empty', async () => {
      const { libraryApi } = await import('@/lib/api/library')
      const db = await import('@/lib/db/indexed-db')

      const localBooks = [{ ...mockBook, id: 'local-b1' }]
      const localCols = [{ ...mockCol, id: 'local-c1' }]
      vi.mocked(libraryApi.getSavedBooks).mockResolvedValue([])
      vi.mocked(libraryApi.getCollections).mockResolvedValue([])
      vi.mocked(db.getAllSavedBooks).mockResolvedValue(localBooks as never[])
      vi.mocked(db.getAllCollections).mockResolvedValue(localCols as never[])

      const { result } = renderHook(() => useLibrary())
      await waitFor(() => expect(result.current.loading).toBe(false))

      expect(result.current.allBooks).toHaveLength(1)
      expect(result.current.allBooks[0].id).toBe('local-b1')
      expect(result.current.collections).toHaveLength(1)
    })

    it('falls back to local when API fails', async () => {
      const { libraryApi } = await import('@/lib/api/library')
      const db = await import('@/lib/db/indexed-db')

      vi.mocked(libraryApi.getSavedBooks).mockRejectedValue(new Error('Network error'))
      vi.mocked(libraryApi.getCollections).mockRejectedValue(new Error('Network error'))

      const localBooks = [{ ...mockBook, id: 'local-b1' }]
      const localCols = [{ ...mockCol, id: 'local-c1' }]
      vi.mocked(db.getAllSavedBooks).mockResolvedValue(localBooks as never[])
      vi.mocked(db.getAllCollections).mockResolvedValue(localCols as never[])

      const { result } = renderHook(() => useLibrary())
      await waitFor(() => expect(result.current.loading).toBe(false))

      expect(result.current.allBooks).toHaveLength(1)
      expect(result.current.allBooks[0].id).toBe('local-b1')
      expect(result.current.collections).toHaveLength(1)
    })

    it('default tab returns all books for unknown tab', () => {
    const books = [{ ...mockBook, id: 'b1' }, { ...mockBook, id: 'b2' }] as never[]
    useLibraryStore.setState({ initialized: true, books, activeTab: 'unknown' as never })
    const { result } = renderHook(() => useLibrary())
    expect(result.current.books).toHaveLength(2)
  })

  it('cancels load on unmount', async () => {
      const { libraryApi } = await import('@/lib/api/library')
      vi.mocked(libraryApi.getSavedBooks).mockImplementation(
        () => new Promise((r) => setTimeout(() => r([] as never), 10000)),
      )
      vi.mocked(libraryApi.getCollections).mockResolvedValue([])

      const { unmount } = renderHook(() => useLibrary())
      unmount()

      expect(useLibraryStore.getState().loading).toBe(true)
    })
  })
})
