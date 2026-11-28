import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useReviews } from '@/lib/hooks/use-reviews'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    language: 'en',
    direction: 'ltr',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const mockStore = {
  reviews: [],
  loading: false,
  initialized: false,
  error: null,
  setReviews: vi.fn(),
  setLoading: vi.fn(),
  setInitialized: vi.fn(),
  setError: vi.fn(),
  addReview: vi.fn(),
  incrementHelpful: vi.fn(),
  decrementHelpful: vi.fn(),
}

vi.mock('@/lib/stores/review-store', () => ({
  useReviewStore: Object.assign(
    (sel?: any) => sel ? sel(mockStore) : mockStore,
    { getState: () => mockStore, setState: vi.fn((s: any) => Object.assign(mockStore, s)), subscribe: () => () => {}, destroy: () => {} },
  ),
  computeDistribution: (reviews: any[]) => {
    const dist = [0, 0, 0, 0, 0]
    for (const r of reviews) {
      const idx = Math.min(Math.max(Math.round(r.rating), 1), 5) - 1
      dist[idx]++
    }
    return dist
  },
}))

const mockGetReviews = vi.fn()
const mockCreateReview = vi.fn()
const mockMarkHelpful = vi.fn()
const mockDeleteReview = vi.fn()

vi.mock('@/lib/api/reviews', () => ({
  reviewsApi: {
    getReviews: (...args: any[]) => mockGetReviews(...args),
    createReview: (...args: any[]) => mockCreateReview(...args),
    markHelpful: (...args: any[]) => mockMarkHelpful(...args),
    deleteReview: (...args: any[]) => mockDeleteReview(...args),
  },
}))

describe('useReviews', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockStore.reviews = []
    mockStore.loading = false
    mockStore.initialized = false
    mockStore.error = null
    mockGetReviews.mockResolvedValue([])
  })

  it('loads reviews on mount if not initialized', async () => {
    mockGetReviews.mockResolvedValue([
      { id: 'r1', rating: 4, text: 'Good', created_at: '2024-01-01', helpful_count: 2, user: { name: 'A' } },
    ] as any)

    renderHook(() => useReviews())

    await vi.waitFor(() => {
      expect(mockGetReviews).toHaveBeenCalled()
    })
    // setReviews lands after getReviews plus the book-title resolution hop, so
    // it has to be awaited too — asserting it synchronously races the promise.
    await vi.waitFor(() => {
      expect(mockStore.setReviews).toHaveBeenCalled()
    })
  })

  it('returns distribution based on store reviews', () => {
    mockStore.reviews = [
      { id: '1', name: '', avatar: '', rating: 5, date: '', text: '', helpfulCount: 0 } as never,
      { id: '2', name: '', avatar: '', rating: 3, date: '', text: '', helpfulCount: 0 } as never,
    ]
    mockStore.initialized = true

    const { result } = renderHook(() => useReviews())

    expect(result.current.distribution).toEqual([0, 0, 1, 0, 1])
  })

  it('does not reload if already initialized', () => {
    mockStore.initialized = true

    renderHook(() => useReviews())

    expect(mockGetReviews).not.toHaveBeenCalled()
  })

  it('onHelpful increments and calls API', async () => {
    mockMarkHelpful.mockResolvedValue(undefined)

    mockStore.reviews = [{ id: 'r1', name: 'A', avatar: '', rating: 4, date: '', text: '', helpfulCount: 3 } as never]
    mockStore.initialized = true

    const { result } = renderHook(() => useReviews())

    await result.current.onHelpful('r1')

    expect(mockStore.incrementHelpful).toHaveBeenCalledWith('r1')
    expect(mockMarkHelpful).toHaveBeenCalledWith('r1')
    expect(mockStore.decrementHelpful).not.toHaveBeenCalled()
  })

  it('onHelpful rolls back the increment on API failure', async () => {
    mockMarkHelpful.mockRejectedValue(new Error('offline'))

    const { result } = renderHook(() => useReviews())

    await expect(result.current.onHelpful('r1')).rejects.toThrow('offline')

    expect(mockStore.incrementHelpful).toHaveBeenCalledWith('r1')
    expect(mockStore.decrementHelpful).toHaveBeenCalledWith('r1')
  })

  it('sets error on API failure during load', async () => {
    mockGetReviews.mockRejectedValue(new Error('API error'))
    mockStore.initialized = false

    renderHook(() => useReviews())

    await vi.waitFor(() => {
      expect(mockStore.setError).toHaveBeenCalledWith('reviews.load_error')
    })
    expect(mockStore.setLoading).toHaveBeenCalledWith(false)
  })

  it('onSubmit calls createReview', async () => {
    mockCreateReview.mockResolvedValue({ id: 'r2', rating: 5, text: 'Great', created_at: '', helpful_count: 0, user: { name: 'B' } } as any)
    mockStore.initialized = true

    const { result } = renderHook(() => useReviews())

    await result.current.onSubmit({ rating: 5, text: 'Great', book_id: 'b1' })

    expect(mockCreateReview).toHaveBeenCalledWith({ rating: 5, text: 'Great', book_id: 'b1' })
  })

  it('onDelete calls deleteReview and filters from store', async () => {
    mockDeleteReview.mockResolvedValue(undefined)
    mockStore.reviews = [
      { id: 'r1', name: 'A', avatar: '', rating: 4, date: '', text: '', helpfulCount: 0 } as never,
      { id: 'r2', name: 'B', avatar: '', rating: 3, date: '', text: '', helpfulCount: 0 } as never,
    ]
    mockStore.initialized = true

    const { result } = renderHook(() => useReviews())

    await result.current.onDelete('r1')

    expect(mockDeleteReview).toHaveBeenCalledWith('r1')
    expect(mockStore.setReviews).toHaveBeenCalledWith(
      [mockStore.reviews[1]],
    )
  })
})
