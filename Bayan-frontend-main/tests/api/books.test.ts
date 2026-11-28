import { describe, it, expect, vi, beforeEach } from 'vitest'
import { booksApi } from '@/lib/api/books'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

describe('booksApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('search calls GET /books/search with params', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { results: [], total: 0, page: 1, page_size: 20, has_next: false, from_scraper: false } })

    await booksApi.search({ q: 'test', page: 1 })

    expect(mockGet).toHaveBeenCalledWith('/books/search', { params: { q: 'test', page: 1 } })
  })

  it('search uses default empty params', async () => {
    const mockGet = vi.mocked(apiClient.get)

    await booksApi.search()

    expect(mockGet).toHaveBeenCalledWith('/books/search', { params: {} })
  })

  it('getById calls GET /books/{id}', async () => {
    const mockGet = vi.mocked(apiClient.get)
    const book = { id: 1, title: 'Test', author: 'A', description: '', tags: [], pub_year: 2024, category_id: 1, file_url: '', file_size_mb: 0, views: 0, downloads: 0 }
    mockGet.mockResolvedValue({ data: book })

    const result = await booksApi.getById(1)

    expect(mockGet).toHaveBeenCalledWith('/books/1')
    expect(result.data.title).toBe('Test')
  })

  it('getCategories calls GET /categories', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: [{ id: 1, name: 'Fiction', parent_id: null }] })

    const result = await booksApi.getCategories()

    expect(mockGet).toHaveBeenCalledWith('/categories')
    expect(result.data[0].name).toBe('Fiction')
  })

  it('getDownloadUrl calls GET /books/{id}/download', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { download_url: 'https://example.com/book.pdf', expires_in: 3600 } })

    const result = await booksApi.getDownloadUrl(1)

    expect(mockGet).toHaveBeenCalledWith('/books/1/download')
    expect(result.data.download_url).toBe('https://example.com/book.pdf')
  })

  it('requestBookFromPage calls POST /requests', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { request_id: 'r1', status: 'pending', is_new: true } })

    const result = await booksApi.requestBookFromPage({ book_id: 1, title: 'My Book' })

    expect(mockPost).toHaveBeenCalledWith('/requests', { book_id: 1, title: 'My Book' })
    expect(result.data.status).toBe('pending')
  })
})
