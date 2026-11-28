import { describe, it, expect, vi, beforeEach } from 'vitest'
import { requestsApi } from '@/lib/api/requests'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}))

describe('requestsApi', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('getRequests returns request list', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { requests: [{ request_id: 'r1', title: 'Book A', status: 'pending', is_new: true, created_at: '' }], total: 1 },
    })

    const result = await requestsApi.getRequests()

    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/requests')
    expect(result.requests).toHaveLength(1)
    expect(result.requests[0].title).toBe('Book A')
  })

  it('createRequest sends correct payload', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { request_id: 'r2', title: 'New Book', status: 'pending', is_new: true },
    })

    const result = await requestsApi.createRequest({ title: 'New Book', author: 'Author' })

    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/requests', { title: 'New Book', author: 'Author' })
    expect(result.request_id).toBe('r2')
  })

  it('createRequest with book_id sends book_id', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { request_id: 'r3', title: 'Existing', status: 'pending', is_new: false },
    })

    await requestsApi.createRequest({ book_id: 42, title: 'Existing' })

    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/requests', { book_id: 42, title: 'Existing' })
  })

  it('deleteRequest calls DELETE', async () => {
    await requestsApi.deleteRequest('r1')
    expect(vi.mocked(apiClient.delete)).toHaveBeenCalledWith('/requests/r1')
  })
})
