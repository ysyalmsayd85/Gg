import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useBookStore } from '@/lib/stores/book-store'
import { booksApi } from '@/lib/api/books'
import { discoverApi } from '@/lib/api/discover'

vi.mock('@/lib/api/books', () => ({
  booksApi: {
    getCategories: vi.fn(),
    search: vi.fn(),
  },
}))

vi.mock('@/lib/api/discover', () => ({
  discoverApi: {
    getAll: vi.fn(),
  },
}))

describe('book-store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useBookStore.setState({
      categories: [],
      trendingBooks: [],
      searchResults: [],
      categoriesLoading: false,
      booksLoading: false,
      error: null,
    })
  })

  it('fetchCategories loads and transforms categories', async () => {
    vi.mocked(booksApi.getCategories).mockResolvedValue({
      data: [{ id: 1, name: 'Fiction', parent_id: null }],
    } as any)

    await useBookStore.getState().fetchCategories()

    const state = useBookStore.getState()
    expect(state.categories).toHaveLength(1)
    expect(state.categories[0].name).toBe('Fiction')
    expect(state.categories[0].id).toBe('1')
    expect(state.categoriesLoading).toBe(false)
  })

  it('fetchCategories handles error gracefully', async () => {
    vi.mocked(booksApi.getCategories).mockRejectedValue(new Error('Network error'))

    await useBookStore.getState().fetchCategories()

    const state = useBookStore.getState()
    expect(state.error).toBe('book.load_categories_error')
    expect(state.categoriesLoading).toBe(false)
  })

  it('fetchTrendingBooks loads and transforms books', async () => {
    vi.mocked(discoverApi.getAll).mockResolvedValue({
      trending: [{ id: '1', title: 'Test Book', author: 'Author', genre: 'Fiction', cover: '/cover.jpg', coverAccent: '#fff', rating: 4 }],
      new_arrivals: [],
      personalized: { based_on: '', books: [] },
      genres: [],
      authors: [],
      seasonal: { id: '', eyebrow: '', title: '', description: '', from: '', to: '', books: [] },
    })

    await useBookStore.getState().fetchTrendingBooks()

    const state = useBookStore.getState()
    expect(state.trendingBooks).toHaveLength(1)
    expect(state.trendingBooks[0].title).toBe('Test Book')
    expect(state.booksLoading).toBe(false)
  })

  it('searchBooks returns results and sets in state', async () => {
    vi.mocked(booksApi.search).mockResolvedValue({
      data: { results: [{ id: 1, title: 'Found', author: 'A', description: '', tags: [], pub_year: 2024, category_id: 1, file_url: '', file_size_mb: 0, views: 0, downloads: 0 }], total: 1, page: 1, page_size: 20, has_next: false, from_scraper: false },
    } as any)

    const result = await useBookStore.getState().searchBooks({ q: 'test' })

    expect(result.total).toBe(1)
    expect(result.results).toHaveLength(1)
    expect(useBookStore.getState().searchResults).toHaveLength(1)
  })

  it('clearSearch resets search results', () => {
    useBookStore.setState({ searchResults: [{ id: 1, title: 'X', author: 'A', description: '', tags: [], pub_year: 2024, category_id: 1, file_url: '', file_size_mb: 0, views: 0, downloads: 0 }] })

    useBookStore.getState().clearSearch()

    expect(useBookStore.getState().searchResults).toEqual([])
  })

  it('fetchTrendingBooks handles error gracefully', async () => {
    vi.mocked(discoverApi.getAll).mockRejectedValue(new Error('Network error'))

    await useBookStore.getState().fetchTrendingBooks()

    const state = useBookStore.getState()
    expect(state.error).toBe('book.load_trending_error')
    expect(state.booksLoading).toBe(false)
  })

  it('searchBooks handles error and returns empty', async () => {
    vi.mocked(booksApi.search).mockRejectedValue('string error')

    const result = await useBookStore.getState().searchBooks({ q: 'fail' })

    expect(result).toEqual({ results: [], total: 0, has_next: false })
    expect(useBookStore.getState().error).toBe('book.search_failed')
    expect(useBookStore.getState().booksLoading).toBe(false)
  })
})
