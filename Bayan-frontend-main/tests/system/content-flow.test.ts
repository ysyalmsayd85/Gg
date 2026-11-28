import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { useBookStore } from '@/lib/stores/book-store'
import { useDiscoverStore } from '@/lib/stores/discover-store'
import { useSearchStore } from '@/lib/stores/search-store'
import { booksApi } from '@/lib/api/books'
import { discoverApi } from '@/lib/api/discover'
import { ApiError, ErrorCode } from '@/lib/types/api'

vi.mock('@/lib/api/books', () => ({
  booksApi: {
    search: vi.fn(),
    getById: vi.fn(),
    getDownloadUrl: vi.fn(),
    requestBookFromPage: vi.fn(),
    getCategories: vi.fn(),
  },
}))

vi.mock('@/lib/api/discover', () => ({
  discoverApi: { getAll: vi.fn() },
}))

vi.mock('@/lib/api/client', () => ({
  default: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  apiClient: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  refreshTokens: vi.fn(),
  isAccessTokenValid: vi.fn(),
  hasStoredTokens: vi.fn(),
  clearTokens: vi.fn(),
  setTokens: vi.fn(),
  getAccessToken: vi.fn(),
  getRefreshToken: vi.fn(),
}))

const mockBookOut = {
  id: 1,
  title: 'كتاب التجربة',
  author: 'كاتب الاختبار',
  description: 'وصف الكتاب',
  tags: ['اختبار', 'تجربة'],
  pub_year: 2024,
  category_id: 1,
  category_name: 'علوم',
  file_url: '/books/1.pdf',
  file_size_mb: 5,
  views: 100,
  downloads: 10,
}

function resetStores() {
  useBookStore.setState({ categories: [], trendingBooks: [], searchResults: [], categoriesLoading: false, booksLoading: false, error: null })
  useDiscoverStore.setState({
    trendingRow: { id: 'trending', title: '', books: [] },
    newArrivalsRow: { id: 'new', title: '', books: [] },
    personalizedRow: { id: 'personal', basedOn: '', books: [] },
    genres: [], authors: [], seasonalSection: { id: '', eyebrow: '', title: '', description: '', from: '', to: '', books: [] },
    loading: false, error: null,
  })
  useSearchStore.setState({ query: '', results: [], filters: { categories: [], languages: ['ar'], yearRange: [1900, 2026] }, page: 1, pageSize: 25, totalResults: 0, hasNext: false, isLoading: false, recentSearches: [] })
}

describe('Content Discovery Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetStores()
  })

  afterEach(() => { vi.restoreAllMocks() })

  describe('Browse & Discover', () => {
    it('fetches categories', async () => {
      const apiCats = [{ id: 1, name: 'علوم', parent_id: null }, { id: 2, name: 'أدب', parent_id: null }]
      vi.mocked(booksApi.getCategories).mockResolvedValue({ data: apiCats } as any)
      await useBookStore.getState().fetchCategories()
      const cats = useBookStore.getState().categories
      expect(cats).toHaveLength(2)
      expect(cats[0].name).toBe('علوم')
    })

    it('fetches trending books', async () => {
      const discoverData = {
        trending: [{ id: 1, title: 'Trending Book', author: 'Author', category: 'علوم', views: 100, cover_color: { from: '#667eea', to: '#764ba2' } }],
        new_arrivals: [], personalized: [], genres: [], authors: [], seasonal: [],
      }
      vi.mocked(discoverApi.getAll).mockResolvedValue(discoverData as any)
      await useBookStore.getState().fetchTrendingBooks()
      const books = useBookStore.getState().trendingBooks
      expect(books).toHaveLength(1)
      expect(books[0].title).toBe('Trending Book')
    })

    it('loads discover page with all sections', async () => {
      const discoverData = {
        trending: [{ id: '1', title: 'شائع', author: 'كاتب', genre: 'علوم', cover: '/placeholder.svg', coverAccent: '#764ba2', rating: 4 }],
        new_arrivals: [{ id: '2', title: 'جديد', author: 'كاتب', genre: 'أدب', cover: '/placeholder.svg', coverAccent: '#f5576c' }],
        personalized: { based_on: 'علوم', books: [{ id: '3', title: 'موصى به', author: 'كاتب', genre: 'علوم', cover: '/placeholder.svg', coverAccent: '#00f2fe' }] },
        genres: [{ id: '1', name: 'علوم', description: '', from: '#667eea', to: '#764ba2', count: 50 }],
        authors: [{ id: '1', name: 'كاتب عظيم', initials: 'ك', color: '#667eea', book_count: 5 }],
        seasonal: { id: '1', eyebrow: '', title: 'موسم الصيف', description: '', from: '', to: '', books: [{ id: '4', title: 'كتاب موسمي', author: 'كاتب', genre: 'أدب', cover: '/placeholder.svg', coverAccent: '#38f9d7' }] },
      }
      vi.mocked(discoverApi.getAll).mockResolvedValue(discoverData as any)
      await useDiscoverStore.getState().fetchAll()
      const s = useDiscoverStore.getState()
      expect(s.trendingRow.books).toHaveLength(1)
      expect(s.newArrivalsRow.books).toHaveLength(1)
      expect(s.personalizedRow.books).toHaveLength(1)
      expect(s.genres).toHaveLength(1)
      expect(s.authors).toHaveLength(1)
      expect(s.seasonalSection.books).toHaveLength(1)
      expect(s.loading).toBe(false)
    })

    it('handles discover API failure', async () => {
      vi.mocked(discoverApi.getAll).mockRejectedValue(new Error('Network error'))
      await useDiscoverStore.getState().fetchAll()
      expect(useDiscoverStore.getState().error).toBeTruthy()
      expect(useDiscoverStore.getState().loading).toBe(false)
    })
  })

  describe('Search & Book Detail', () => {
    it('searches books', async () => {
      vi.mocked(booksApi.search).mockResolvedValue({ data: { results: [mockBookOut], total: 1, page: 1, page_size: 25, has_next: false, from_scraper: false } } as any)
      const result = await useBookStore.getState().searchBooks({ q: 'تجربة', page: 1, page_size: 25 })
      expect(booksApi.search).toHaveBeenCalledWith({ q: 'تجربة', page: 1, page_size: 25 })
      expect(result.results).toHaveLength(1)
      expect(result.total).toBe(1)
    })

    it('handles search with no results', async () => {
      vi.mocked(booksApi.search).mockResolvedValue({ data: { results: [], total: 0, page: 1, page_size: 25, has_next: false, from_scraper: false } } as any)
      const result = await useBookStore.getState().searchBooks({ q: 'xyznotfound' })
      expect(result.results).toHaveLength(0)
      expect(result.total).toBe(0)
    })

    it('gets book detail by ID', async () => {
      vi.mocked(booksApi.getById).mockResolvedValue({ data: mockBookOut } as any)
      const res = await booksApi.getById(1)
      expect(booksApi.getById).toHaveBeenCalledWith(1)
      expect(res.data.title).toBe('كتاب التجربة')
    })

    it('gets download URL', async () => {
      vi.mocked(booksApi.getDownloadUrl).mockResolvedValue({ data: { download_url: '/download/1', expires_in: 3600 } } as any)
      const res = await booksApi.getDownloadUrl(1)
      expect(booksApi.getDownloadUrl).toHaveBeenCalledWith(1)
      expect(res.data.download_url).toBe('/download/1')
    })

    it('handles book not found', async () => {
      vi.mocked(booksApi.getById).mockRejectedValue(new ApiError(ErrorCode.NOT_FOUND, 404, 'Book not found'))
      await expect(booksApi.getById(999)).rejects.toThrow(ApiError)
    })

    it('searches with filters', async () => {
      vi.mocked(booksApi.search).mockResolvedValue({ data: { results: [mockBookOut], total: 1, page: 1, page_size: 25, has_next: false, from_scraper: false } } as any)
      const result = await useBookStore.getState().searchBooks({ q: 'علوم', category_id: 1, page: 1, page_size: 25 })
      expect(booksApi.search).toHaveBeenCalledWith({ q: 'علوم', category_id: 1, page: 1, page_size: 25 })
      expect(result.results).toHaveLength(1)
    })

    it('supports paginated search', async () => {
      const allBooks = Array.from({ length: 50 }, (_, i) => ({ ...mockBookOut, id: i + 1, title: `كتاب ${i + 1}` }))
      vi.mocked(booksApi.search).mockResolvedValue({ data: { results: allBooks.slice(0, 25), total: 50, page: 1, page_size: 25, has_next: true, from_scraper: false } } as any)
      const page1 = await useBookStore.getState().searchBooks({ q: 'كتاب', page: 1, page_size: 25 })
      expect(page1.results).toHaveLength(25)
      expect(page1.has_next).toBe(true)
    })
  })

  describe('Search Store', () => {
    it('persists recent searches', () => {
      useSearchStore.getState().addRecentSearch('ذكاء اصطناعي')
      useSearchStore.getState().addRecentSearch('برمجة')
      useSearchStore.getState().addRecentSearch('تطوير الذات')
      expect(useSearchStore.getState().recentSearches).toHaveLength(3)
      expect(useSearchStore.getState().recentSearches[0]).toBe('تطوير الذات')
    })

    it('caps recent searches at 10', () => {
      for (let i = 0; i < 15; i++) useSearchStore.getState().addRecentSearch(`بحث ${i}`)
      expect(useSearchStore.getState().recentSearches).toHaveLength(10)
    })

    it('moves duplicate recent search to top', () => {
      useSearchStore.getState().addRecentSearch('كتاب')
      useSearchStore.getState().addRecentSearch('علوم')
      useSearchStore.getState().addRecentSearch('كتاب')
      expect(useSearchStore.getState().recentSearches[0]).toBe('كتاب')
      expect(useSearchStore.getState().recentSearches).toHaveLength(2)
    })

    it('clears recent searches', () => {
      useSearchStore.getState().addRecentSearch('test')
      useSearchStore.getState().clearRecentSearches()
      expect(useSearchStore.getState().recentSearches).toHaveLength(0)
    })
  })
})
