import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reviewsApi } from '@/lib/api/reviews'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('reviewsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getReviews calls GET /reviews?user=me', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { reviews: [], total: 0 } })

    const result = await reviewsApi.getReviews()

    expect(mockGet).toHaveBeenCalledWith('/reviews', { params: { user: 'me' } })
    expect(result).toEqual([])
  })

  it('createReview calls POST /reviews with book_id', async () => {
    const mockPost = vi.mocked(apiClient.post)
    const review = { id: 'r1', rating: 5, text: 'Great', book_id: 'b1', helpful_count: 0, created_at: new Date().toISOString() }
    mockPost.mockResolvedValue({ data: review })

    const result = await reviewsApi.createReview({ rating: 5, text: 'Great', book_id: 'b1' })

    expect(mockPost).toHaveBeenCalledWith('/reviews', { rating: 5, text: 'Great', book_id: 'b1' })
    expect(result.rating).toBe(5)
  })

  it('getByBookId calls GET /books/{id}/reviews', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { reviews: [{ id: 'r1', rating: 4, helpful_count: 0, created_at: '' }], total: 1 } })

    const result = await reviewsApi.getByBookId(1)

    expect(mockGet).toHaveBeenCalledWith('/books/1/reviews')
    expect(result).toHaveLength(1)
  })

  it('deleteReview calls DELETE /reviews/{id}', async () => {
    const mockDelete = vi.mocked(apiClient.delete)
    mockDelete.mockResolvedValue({})

    await reviewsApi.deleteReview('r1')

    expect(mockDelete).toHaveBeenCalledWith('/reviews/r1')
  })
})
