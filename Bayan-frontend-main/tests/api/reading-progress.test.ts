import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readingProgressApi } from '@/lib/api/reading-progress'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

describe('readingProgressApi', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('put sends page/total_pages/percent to the reading-progress endpoint', async () => {
    vi.mocked(apiClient.put).mockResolvedValue({
      data: { book_id: 'b1', page: 4, percent: 40, updated_at: '2026-01-01T00:00:00Z' },
    })
    const result = await readingProgressApi.put('b1', { page: 4, total_pages: 10, percent: 40 })
    expect(apiClient.put).toHaveBeenCalledWith('/users/me/reading-progress/b1', {
      page: 4,
      total_pages: 10,
      percent: 40,
    })
    expect(result.book_id).toBe('b1')
    expect(result.updated_at).toBe('2026-01-01T00:00:00Z')
  })

  it('get returns the mapped record', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { book_id: 7, page: 3, updatedAt: '2026-02-02T00:00:00Z' },
    })
    const result = await readingProgressApi.get('7')
    expect(apiClient.get).toHaveBeenCalledWith('/users/me/reading-progress/7')
    expect(result).toEqual({
      book_id: '7',
      page: 3,
      total_pages: undefined,
      percent: undefined,
      updated_at: '2026-02-02T00:00:00Z',
    })
  })

  it('get resolves null on 404 (no saved position yet)', async () => {
    vi.mocked(apiClient.get).mockRejectedValue({ status: 404 })
    await expect(readingProgressApi.get('b1')).resolves.toBeNull()
  })

  it('get rethrows non-404 errors', async () => {
    vi.mocked(apiClient.get).mockRejectedValue({ status: 500 })
    await expect(readingProgressApi.get('b1')).rejects.toEqual({ status: 500 })
  })

  it('getAll unwraps the records envelope', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { records: [{ book_id: 'b1', page: 2, percent: 20, updated_at: '' }], total: 1 },
    })
    const records = await readingProgressApi.getAll()
    expect(apiClient.get).toHaveBeenCalledWith('/users/me/reading-progress')
    expect(records).toHaveLength(1)
    expect(records[0].book_id).toBe('b1')
  })

  it('getAll accepts a bare array response shape', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [{ book_id: 'b2', page: 9, updated_at: '' }],
    })
    const records = await readingProgressApi.getAll()
    expect(records[0].book_id).toBe('b2')
  })
})
