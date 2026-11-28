import { describe, it, expect, beforeEach } from 'vitest'
import { useReviewStore, computeDistribution } from '@/lib/stores/review-store'

describe('review-store', () => {
  beforeEach(() => {
    useReviewStore.setState({ reviews: [], loading: true, initialized: false, error: null })
  })

  it('starts with empty state', () => {
    const s = useReviewStore.getState()
    expect(s.reviews).toEqual([])
    expect(s.loading).toBe(true)
    expect(s.initialized).toBe(false)
  })

  it('setReviews replaces reviews', () => {
    useReviewStore.getState().setReviews([
      { id: 'r1', name: 'A', avatar: '', rating: 4, date: '', text: 'Good', helpfulCount: 2 },
    ])
    expect(useReviewStore.getState().reviews).toHaveLength(1)
  })

  it('addReview prepends to reviews', () => {
    useReviewStore.getState().setReviews([
      { id: 'r1', name: 'A', avatar: '', rating: 3, date: '', text: 'Old', helpfulCount: 0 },
    ])
    useReviewStore.getState().addReview(
      { id: 'r2', name: 'B', avatar: '', rating: 5, date: '', text: 'New', helpfulCount: 0 },
    )
    expect(useReviewStore.getState().reviews).toHaveLength(2)
    expect(useReviewStore.getState().reviews[0].id).toBe('r2')
  })

  it('incrementHelpful increases count', () => {
    useReviewStore.getState().setReviews([
      { id: 'r1', name: 'A', avatar: '', rating: 4, date: '', text: 'Nice', helpfulCount: 5 },
    ])
    useReviewStore.getState().incrementHelpful('r1')
    expect(useReviewStore.getState().reviews[0].helpfulCount).toBe(6)
  })

  it('computeDistribution returns correct 5-star buckets', () => {
    const reviews = [
      { id: '1', name: '', avatar: '', rating: 5, date: '', text: '', helpfulCount: 0 },
      { id: '2', name: '', avatar: '', rating: 4, date: '', text: '', helpfulCount: 0 },
      { id: '3', name: '', avatar: '', rating: 4, date: '', text: '', helpfulCount: 0 },
      { id: '4', name: '', avatar: '', rating: 2, date: '', text: '', helpfulCount: 0 },
      { id: '5', name: '', avatar: '', rating: 1, date: '', text: '', helpfulCount: 0 },
    ]
    const dist = computeDistribution(reviews)
    expect(dist).toEqual([1, 1, 0, 2, 1])
  })

  it('computeDistribution clamps invalid ratings', () => {
    const reviews = [
      { id: '1', name: '', avatar: '', rating: 0, date: '', text: '', helpfulCount: 0 },
      { id: '2', name: '', avatar: '', rating: 6, date: '', text: '', helpfulCount: 0 },
    ]
    const dist = computeDistribution(reviews)
    expect(dist).toHaveLength(5)
    expect(dist[0]).toBe(1)
    expect(dist[4]).toBe(1)
  })

  it('setLoading updates loading', () => {
    useReviewStore.getState().setLoading(false)
    expect(useReviewStore.getState().loading).toBe(false)
  })

  it('setInitialized updates initialized', () => {
    useReviewStore.getState().setInitialized(true)
    expect(useReviewStore.getState().initialized).toBe(true)
  })

  it('setError updates error', () => {
    useReviewStore.getState().setError('err')
    expect(useReviewStore.getState().error).toBe('err')
  })
})
