import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reportApi } from '@/lib/api/report'
import { adminsApi } from '@/lib/api/admins'
import { booksApi } from '@/lib/api/books'
import { reviewsApi } from '@/lib/api/reviews'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('reportApi', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('reportBook posts to /books/{id}/report', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { id: 'r1', reason: 'spam', status: 'pending' } })
    const result = await reportApi.reportBook(5, { reason: 'spam', description: 'bot' })
    expect(mockPost).toHaveBeenCalledWith('/books/5/report', { reason: 'spam', description: 'bot' })
    expect(result.data.reason).toBe('spam')
  })

  it('reportReview posts to /reviews/{id}/report', async () => {
    const mockPost = vi.mocked(apiClient.post)
    await reportApi.reportReview('rv1', { reason: 'offensive' })
    expect(mockPost).toHaveBeenCalledWith('/reviews/rv1/report', { reason: 'offensive' })
  })

  it('getReports sends pagination params', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { results: [], total: 0 } })
    await reportApi.getReports({ page: 2, page_size: 25 })
    expect(mockGet).toHaveBeenCalledWith('/reports', { params: { page: 2, page_size: 25 } })
  })
})

describe('adminsApi', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('list maps the response to users', async () => {
    const mockGet = vi.mocked(apiClient.get)
    const user = { user_id: 'u1', email: 'a@b.com', name: 'A', granted_at: null, granted_by: null, granted_by_name: null }
    mockGet.mockResolvedValue({ data: { users: [user], total: 1 } })
    const result = await adminsApi.list()
    expect(mockGet).toHaveBeenCalledWith('/admin/admin-users')
    expect(result).toEqual([user])
  })

  it('add grants a user', async () => {
    const mockPost = vi.mocked(apiClient.post)
    await adminsApi.add({ user_id: 'u1' })
    expect(mockPost).toHaveBeenCalledWith('/admin/admin-users/grant', { user_id: 'u1' })
  })

  it('remove revokes a user', async () => {
    const mockPost = vi.mocked(apiClient.post)
    await adminsApi.remove('u1')
    expect(mockPost).toHaveBeenCalledWith('/admin/admin-users/revoke', { user_id: 'u1' })
  })
})

describe('booksApi.getLicense', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('fetches license info for a book', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { book_id: 5, license_type: 'cc-by', license_url: 'https://l' } })
    const result = await booksApi.getLicense(5)
    expect(mockGet).toHaveBeenCalledWith('/books/5/license')
    expect(result.data.license_type).toBe('cc-by')
  })
})

describe('reviewsApi.markHelpful', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('posts the helpful marker', async () => {
    const mockPost = vi.mocked(apiClient.post)
    await reviewsApi.markHelpful('rv1')
    expect(mockPost).toHaveBeenCalledWith('/reviews/rv1/helpful')
  })
})