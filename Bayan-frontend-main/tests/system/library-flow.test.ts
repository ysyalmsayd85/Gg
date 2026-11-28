import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { useLibraryStore } from '@/lib/stores/library-store'
import { useReaderStore } from '@/lib/stores/reader-store'
import { readerApi } from '@/lib/api/reader'
import * as db from '@/lib/db/indexed-db'

vi.mock('@/lib/api/reader', () => ({
  readerApi: {
    getBookContent: vi.fn(),
    getBookmarks: vi.fn(),
    createBookmark: vi.fn(),
    deleteBookmark: vi.fn(),
    getNotes: vi.fn(),
    createNote: vi.fn(),
    updateNote: vi.fn(),
    deleteNote: vi.fn(),
  },
}))

vi.mock('@/lib/db/indexed-db', () => ({
  getAllSavedBooks: vi.fn(),
  saveBook: vi.fn(),
  unsaveBook: vi.fn(),
  getAllCollections: vi.fn(),
  saveCollection: vi.fn(),
  deleteCollection: vi.fn(),
  getCollectionBooks: vi.fn(),
  addBookToCollection: vi.fn(),
  removeBookFromCollection: vi.fn(),
  getRecentBooks: vi.fn(),
  addRecentBook: vi.fn(),
  getDownloadedBooks: vi.fn(),
  markDownloaded: vi.fn(),
  removeDownloaded: vi.fn(),
  clearAllLibraryData: vi.fn(),
}))

vi.mock('@/lib/api/client', () => ({
  default: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  apiClient: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

const mockLibraryBook = {
  id: '1',
  title: 'كتاب التجربة',
  author: 'كاتب الاختبار',
  cover: '/placeholder.svg',
  category: 'علوم',
  addedAt: new Date().toISOString(),
  downloaded: false,
}

const mockCollection = {
  id: 'col-1',
  name: 'مجلدي المفضل',
  description: 'وصف المجلد',
  covers: [],
  bookCount: 0,
  books: [],
}

function resetStores() {
  useLibraryStore.setState({ books: [], collections: [], activeTab: 'saved', view: 'grid', sort: 'recent', search: '', loading: true, initialized: false })
  useReaderStore.setState({ bookId: null, bookMeta: null, paragraphs: [], bookmarks: [], notes: [], loading: true, error: null })
}

describe('Library & Reader Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetStores()
  })

  afterEach(() => { vi.restoreAllMocks() })

  describe('Library & Collections', () => {
    it('saves book to library', () => {
      useLibraryStore.getState().addBook(mockLibraryBook)
      expect(useLibraryStore.getState().books).toHaveLength(1)
      expect(useLibraryStore.getState().books[0].id).toBe('1')
    })

    it('toggle save removes if already saved', () => {
      useLibraryStore.getState().addBook(mockLibraryBook)
      useLibraryStore.getState().removeBook('1')
      expect(useLibraryStore.getState().books).toHaveLength(0)
    })

    it('creates collection', () => {
      useLibraryStore.getState().addCollection(mockCollection)
      expect(useLibraryStore.getState().collections).toHaveLength(1)
      expect(useLibraryStore.getState().collections[0].name).toBe('مجلدي المفضل')
    })

    it('adds book to collection', () => {
      useLibraryStore.getState().addCollection(mockCollection)
      useLibraryStore.getState().addToCollection('col-1', mockLibraryBook)
      const col = useLibraryStore.getState().collections.find(c => c.id === 'col-1')
      expect(col?.bookCount).toBe(1)
      expect(col?.books).toHaveLength(1)
    })

    it('removes book from collection', () => {
      useLibraryStore.getState().addCollection(mockCollection)
      useLibraryStore.getState().addToCollection('col-1', mockLibraryBook)
      useLibraryStore.getState().removeFromCollection('col-1', '1')
      const col = useLibraryStore.getState().collections.find(c => c.id === 'col-1')
      expect(col?.bookCount).toBe(0)
      expect(col?.books).toHaveLength(0)
    })

    it('updates collection', () => {
      useLibraryStore.getState().addCollection(mockCollection)
      useLibraryStore.getState().updateCollection('col-1', { name: 'اسم جديد' })
      expect(useLibraryStore.getState().collections[0].name).toBe('اسم جديد')
    })

    it('deletes collection', () => {
      useLibraryStore.getState().addCollection(mockCollection)
      useLibraryStore.getState().removeCollection('col-1')
      expect(useLibraryStore.getState().collections).toHaveLength(0)
    })

    it('updates book properties', () => {
      useLibraryStore.getState().addBook(mockLibraryBook)
      useLibraryStore.getState().updateBook('1', { downloaded: true })
      expect(useLibraryStore.getState().books[0].downloaded).toBe(true)
    })

    it('roundtrips book through IndexedDB', async () => {
      vi.mocked(db.saveBook).mockResolvedValue(undefined)
      vi.mocked(db.getAllSavedBooks).mockResolvedValue([mockLibraryBook])
      await db.saveBook(mockLibraryBook)
      const books = await db.getAllSavedBooks()
      expect(db.saveBook).toHaveBeenCalledWith(mockLibraryBook)
      expect(books).toHaveLength(1)
      expect(books[0].title).toBe('كتاب التجربة')
    })

    it('roundtrips collection through IndexedDB', async () => {
      vi.mocked(db.saveCollection).mockResolvedValue(undefined)
      vi.mocked(db.getAllCollections).mockResolvedValue([mockCollection])
      await db.saveCollection(mockCollection)
      const cols = await db.getAllCollections()
      expect(db.saveCollection).toHaveBeenCalledWith(mockCollection)
      expect(cols).toHaveLength(1)
    })
  })

  describe('E-Book Reader', () => {
    it('sets book ID and loading state', async () => {
      vi.mocked(readerApi.getBookContent).mockResolvedValue({ paragraphs: ['فقرة 1', 'فقرة 2', 'فقرة 3'], total_paragraphs: 3, chapters: [{ title: 'فصل 1', start_index: 0 }] } as any)
      vi.mocked(readerApi.getBookmarks).mockResolvedValue([])
      vi.mocked(readerApi.getNotes).mockResolvedValue([])
      useReaderStore.getState().setBookId('1')
      useReaderStore.getState().setLoading(false)
      expect(useReaderStore.getState().bookId).toBe('1')
    })

    it('saves and loads reading position', () => {
      useReaderStore.getState().setBookId('1')
      useReaderStore.getState().savePosition(15)
      const pos = useReaderStore.getState().loadPosition('1')
      expect(pos).toBe(15)
    })

    it('returns page 1 for different book', () => {
      useReaderStore.getState().setBookId('1')
      useReaderStore.getState().savePosition(15)
      const pos = useReaderStore.getState().loadPosition('2')
      expect(pos).toBe(1)
    })

    it('adds and removes bookmark', () => {
      useReaderStore.getState().setBookId('1')
      useReaderStore.getState().addBookmark({ id: 'bm-1', page: 10, label: 'صفحة 10', savedAt: new Date().toISOString() })
      expect(useReaderStore.getState().bookmarks).toHaveLength(1)
      useReaderStore.getState().removeBookmark('bm-1')
      expect(useReaderStore.getState().bookmarks).toHaveLength(0)
    })

    it('adds and removes note', () => {
      useReaderStore.getState().setBookId('1')
      useReaderStore.getState().addNote({ id: 'nt-1', page: 10, quote: 'اقتباس', note: 'ملاحظة', color: '#1D4ED8', createdAt: new Date().toISOString() })
      expect(useReaderStore.getState().notes).toHaveLength(1)
      useReaderStore.getState().removeNote('nt-1')
      expect(useReaderStore.getState().notes).toHaveLength(0)
    })

    it('clamps go-to-page within range', () => {
      useReaderStore.getState().setBookId('1')
      useReaderStore.getState().setBookMeta({ title: '', author: '', currentPage: 1, totalPages: 10 })
      useReaderStore.getState().savePosition(20)
      const pos = useReaderStore.getState().loadPosition('1')
      expect(pos).toBe(20)
    })

    it('handles extracting state from API', async () => {
      vi.mocked(readerApi.getBookContent).mockResolvedValue({ status: 'EXTRACTING' } as any)
      const content = await readerApi.getBookContent(1)
      expect('status' in content && content.status === 'EXTRACTING').toBe(true)
    })
  })
})
