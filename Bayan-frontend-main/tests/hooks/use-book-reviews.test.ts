import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useBookReviews } from '@/lib/hooks/use-book-reviews'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    language: 'en',
    direction: 'ltr',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const mockGetByBookId = vi.fn()
const mockCreateReview = vi.fn()
const mockMarkHelpful = vi.fn()

vi.mock('@/lib/api/reviews', () => ({
  reviewsApi: {
    getByBookId: (...args: any[]) => mockGetByBookId(...args),
    createReview: (...args: any[]) => mockCreateReview(...args),
    markHelpful: (...args: any[]) => mockMarkHelpful(...args),
  },
}))

const apiReview = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  user_id: 'u1',
  rating: 4,
  text: 'Good',
  helpful_count: 2,
  created_at: '2024-01-01T00:00:00Z',
  ...over,
})

describe('useBookReviews', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetByBookId.mockResolvedValue([])
  })

  it('loads and maps book reviews on mount', async () => {
    mockGetByBookId.mockResolvedValue([apiReview()])

    const { result } = renderHook(() => useBookReviews('5'))

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })
    expect(mockGetByBookId).toHaveBeenCalledWith(5)
    expect(result.current.reviews).toEqual([
      {
        id: 'r1',
        user_id: 'u1',
        name: 'reviews.anonymous_user',
        avatar: '/placeholder.svg',
        rating: 4,
        date: '2024-01-01T00:00:00Z',
        text: 'Good',
        helpfulCount: 2,
      },
    ])
  })

  it('does not fetch for an invalid book id', async () => {
    const { result } = renderHook(() => useBookReviews('abc'))

    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })
    expect(mockGetByBookId).not.toHaveBeenCalled()
    expect(result.current.reviews).toEqual([])
  })

  it('sets error when loading fails', async () => {
    mockGetByBookId.mockRejectedValue(new Error('network down'))

    const { result } = renderHook(() => useBookReviews('5'))

    await waitFor(() => {
      expect(result.current.error).toBe('reviews.load_error')
    })
    expect(result.current.loading).toBe(false)
  })

  it('submit prepends the created review without a reload', async () => {
    mockGetByBookId.mockResolvedValue([apiReview()])
    mockCreateReview.mockResolvedValue(
      apiReview({ id: 'r2', rating: 5, text: 'Great', helpful_count: 0 }),
    )

    const { result } = renderHook(() => useBookReviews('5'))
    await waitFor(() => {
      expect(result.current.reviews).toHaveLength(1)
    })

    const payload = { rating: 5, text: 'Great', book_id: '5' }
    let created: unknown
    await act(async () => {
      created = await result.current.submit(payload)
    })

    expect(mockCreateReview).toHaveBeenCalledWith(payload)
    expect((created as { id: string }).id).toBe('r2')
    expect(result.current.submitting).toBe(false)
    expect(result.current.reviews.map((r) => r.id)).toEqual(['r2', 'r1'])
  })

  it('submit failure rethrows and keeps the list unchanged', async () => {
    mockGetByBookId.mockResolvedValue([apiReview()])
    mockCreateReview.mockRejectedValue(new Error('boom'))

    const { result } = renderHook(() => useBookReviews('5'))
    await waitFor(() => {
      expect(result.current.reviews).toHaveLength(1)
    })

    await act(async () => {
      await expect(
        result.current.submit({ rating: 3, text: 'Meh review', book_id: '5' }),
      ).rejects.toThrow('boom')
    })

    expect(result.current.reviews).toHaveLength(1)
    expect(result.current.reviews[0].id).toBe('r1')
    expect(result.current.submitting).toBe(false)
  })

  it('helpful applies an optimistic increment and persists it', async () => {
    mockGetByBookId.mockResolvedValue([apiReview()])
    mockMarkHelpful.mockResolvedValue(undefined)

    const { result } = renderHook(() => useBookReviews('5'))
    await waitFor(() => {
      expect(result.current.reviews).toHaveLength(1)
    })

    await act(async () => {
      await result.current.helpful('r1')
    })

    expect(mockMarkHelpful).toHaveBeenCalledWith('r1')
    expect(result.current.reviews[0].helpfulCount).toBe(3)
  })

  it('helpful rolls back the increment when the request fails', async () => {
    mockGetByBookId.mockResolvedValue([apiReview()])
    mockMarkHelpful.mockRejectedValueOnce(new Error('offline'))

    const { result } = renderHook(() => useBookReviews('5'))
    await waitFor(() => {
      expect(result.current.reviews).toHaveLength(1)
    })

    await act(async () => {
      await expect(result.current.helpful('r1')).rejects.toThrow('offline')
    })

    expect(result.current.reviews[0].helpfulCount).toBe(2)
  })
})
