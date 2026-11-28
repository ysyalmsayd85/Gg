import { describe, it, expect, vi, beforeEach } from 'vitest'
import { adminApi } from '@/lib/api/admin'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('adminApi', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('getStats transforms raw data into AdminStats', async () => {
    const mockGet = vi.mocked(apiClient.get)
    const raw = {
      total_users: 100, total_books: 500, active_requests: 10, pending_requests: 5,
      total_reviews: 200, books_by_category: { Fiction: 50, Science: 30 },
      requests_by_status: { pending: 5, completed: 10 }, new_users_today: 3, books_added_today: 7,
    }
    mockGet
      .mockResolvedValueOnce({ data: raw })
      .mockResolvedValue({ data: [{ id: 1, name: 'Fiction' }, { id: 2, name: 'Science' }] })

    const result = await adminApi.getStats()

    expect(mockGet).toHaveBeenCalledWith('/admin/stats')
    expect(result.total_users).toBe(100)
    expect(result.total_requests).toBe(15)
    expect(result.books_by_category).toHaveLength(2)
    expect(result.books_by_category[0]).toEqual({ category: 'Fiction', count: 50 })
    expect(result.requests_by_status).toHaveLength(2)
  })

  it('getUsers calls GET /admin/users with pagination', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { users: [{ id: 1, name: 'A', email: 'a@b.com', is_active: true, is_admin: false, created_at: '', books_count: 0 }], total: 1 } })

    const result = await adminApi.getUsers(1, 20)

    expect(mockGet).toHaveBeenCalledWith('/admin/users', { params: { page: 1, page_size: 20 } })
    expect(result.users).toHaveLength(1)
  })

  it('toggleUserStatus calls POST /admin/users/{id}/toggle-status', async () => {
    const mockPost = vi.mocked(apiClient.post)
    await adminApi.toggleUserStatus(5)
    expect(mockPost).toHaveBeenCalledWith('/admin/users/5/toggle-status')
  })

  it('getRequests calls GET /admin/requests', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { requests: [{ id: 'r1', title: 'Book', status: 'pending', user_name: 'User', created_at: '' }], total: 1 } })

    const result = await adminApi.getRequests(1)

    expect(mockGet).toHaveBeenCalledWith('/admin/requests', { params: { page: 1, page_size: 20 } })
    expect(result.requests).toHaveLength(1)
  })

  it('updateRequestStatus calls PUT /admin/requests/{id}', async () => {
    const mockPut = vi.mocked(apiClient.put)
    await adminApi.updateRequestStatus('r1', 'completed')
    expect(mockPut).toHaveBeenCalledWith('/admin/requests/r1', { status: 'completed' })
  })

  it('getAuditLog handles array response', async () => {
    const mockGet = vi.mocked(apiClient.get)
    const events = [{ id: 'e1', action: 'login', actor_id: 1, timestamp: '' }]
    mockGet.mockResolvedValue({ data: events })

    const result = await adminApi.getAuditLog(50)

    expect(mockGet).toHaveBeenCalledWith('/admin/audit-log', { params: { limit: 50 } })
    expect(result.events).toHaveLength(1)
    expect(result.total).toBe(1)
  })

  it('getAuditLog handles wrapped object response', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { events: [{ id: 'e1', action: 'logout', actor_id: null, timestamp: '' }], total: 1 } })

    const result = await adminApi.getAuditLog()

    expect(result.events).toHaveLength(1)
    expect(result.total).toBe(1)
  })

  it('getStats keeps raw category ids when the categories call fails', async () => {
    const mockGet = vi.mocked(apiClient.get)
    const raw = {
      total_users: 1, total_books: 2, active_requests: 0, pending_requests: 0,
      total_reviews: 0, books_by_category: { '99': 4 }, requests_by_status: {},
      new_users_today: 0, books_added_today: 0,
    }
    mockGet
      .mockResolvedValueOnce({ data: raw })
      .mockRejectedValueOnce(new Error('categories down'))

    const result = await adminApi.getStats()
    expect(result.books_by_category).toEqual([{ category: '99', count: 4 }])
  })

  it('getStats surfaces a failing stats endpoint', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockRejectedValueOnce(new Error('stats down'))
    await expect(adminApi.getStats()).rejects.toThrow('stats down')
  })

  it('toggleAdminRole calls POST /admin/users/{id}/toggle-admin', async () => {
    const mockPost = vi.mocked(apiClient.post)
    await adminApi.toggleAdminRole(7)
    expect(mockPost).toHaveBeenCalledWith('/admin/users/7/toggle-admin')
  })

  it('getRequests forwards an optional status filter', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { requests: [{ id: 'r1', title: 'Book', status: 'pending', user_name: 'u', created_at: '' }], total: 1 } })
    await adminApi.getRequests(2, 50, 'completed')
    expect(mockGet).toHaveBeenCalledWith('/admin/requests', { params: { page: 2, page_size: 50, status: 'completed' } })
  })

  it('getUploadUrls posts file descriptors', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { items: [{ filename: 'a.pdf', object_key: 'k', upload_url: 'https://u', error: null }] } })
    const files = [{ filename: 'a.pdf', size_bytes: 100, content_type: 'application/pdf' }]
    const result = await adminApi.getUploadUrls(files)
    expect(mockPost).toHaveBeenCalledWith('/admin/books/upload-urls', { files })
    expect(result.data.items).toHaveLength(1)
  })

  it('createIngestJobs posts items', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { jobs: [] } })
    await adminApi.createIngestJobs([{ object_key: 'k', filename: 'a.pdf' }])
    expect(mockPost).toHaveBeenCalledWith('/admin/books/ingest', { items: [{ object_key: 'k', filename: 'a.pdf' }] })
  })

  it('getIngestJobs forwards filter params', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { items: [], total: 0, page: 1, page_size: 20 } })
    await adminApi.getIngestJobs({ status: 'running', page: 1, page_size: 20 })
    expect(mockGet).toHaveBeenCalledWith('/admin/books/ingest-jobs', { params: { status: 'running', page: 1, page_size: 20 } })
  })

  it('updateIngestJob edits metadata', async () => {
    const mockPut = vi.mocked(apiClient.put)
    mockPut.mockResolvedValue({ data: { id: 'j1', book_id: null, status: 'running', message: 'ok' } })
    await adminApi.updateIngestJob('j1', { title: 'New' })
    expect(mockPut).toHaveBeenCalledWith('/admin/books/ingest-jobs/j1', { title: 'New' })
  })

  it('retryIngestJob posts the retry action', async () => {
    const mockPost = vi.mocked(apiClient.post)
    await adminApi.retryIngestJob('j1')
    expect(mockPost).toHaveBeenCalledWith('/admin/books/ingest-jobs/j1/retry')
  })

  it('deleteIngestJob calls DELETE', async () => {
    const mockDelete = vi.mocked(apiClient.delete)
    await adminApi.deleteIngestJob('j1')
    expect(mockDelete).toHaveBeenCalledWith('/admin/books/ingest-jobs/j1')
  })

  it('getContentReports fetches reports with limit and offset', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { reports: [] } })
    await adminApi.getContentReports({ limit: 10, offset: 5 })
    expect(mockGet).toHaveBeenCalledWith('/admin/content-reports', { params: { limit: 10, offset: 5 } })
  })

  it('resolveContentReport posts the resolution', async () => {
    const mockPost = vi.mocked(apiClient.post)
    await adminApi.resolveContentReport('c1', { action: 'approve', note: 'done' })
    expect(mockPost).toHaveBeenCalledWith('/admin/content-reports/c1/resolve', { action: 'approve', note: 'done' })
  })

  it('getSubmissions fetches submissions with params', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { submissions: [] } })
    await adminApi.getSubmissions({ limit: 10 })
    expect(mockGet).toHaveBeenCalledWith('/admin/submissions', { params: { limit: 10 } })
  })

  it('reviewSubmission posts the review action', async () => {
    const mockPost = vi.mocked(apiClient.post)
    await adminApi.reviewSubmission('s1', { action: 'approve', note: 'ok', book_id: 3 })
    expect(mockPost).toHaveBeenCalledWith('/admin/submissions/s1/review', { action: 'approve', note: 'ok', book_id: 3 })
  })
})
