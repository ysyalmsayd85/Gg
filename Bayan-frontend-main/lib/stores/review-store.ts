'use client'

import { create } from 'zustand'

export interface Review {
  id: string
  name: string
  avatar: string
  rating: number
  date: string
  text: string
  helpfulCount: number
}

export interface ReviewStore {
  reviews: Review[]
  loading: boolean
  initialized: boolean
  error: string | null
  setReviews: (reviews: Review[]) => void
  setLoading: (v: boolean) => void
  setInitialized: (v: boolean) => void
  setError: (e: string | null) => void
  addReview: (review: Review) => void
  incrementHelpful: (reviewId: string) => void
  decrementHelpful: (reviewId: string) => void
}

export function computeDistribution(reviews: Review[]): number[] {
  const dist = [0, 0, 0, 0, 0]
  for (const r of reviews) {
    const idx = Math.min(Math.max(Math.round(r.rating), 1), 5) - 1
    dist[idx]++
  }
  return dist
}

export const useReviewStore = create<ReviewStore>((set) => ({
  reviews: [],
  loading: true,
  initialized: false,
  error: null,

  setReviews: (reviews) => set({ reviews }),
  setLoading: (loading) => set({ loading }),
  setInitialized: (v) => set({ initialized: v }),
  setError: (e) => set({ error: e }),

  addReview: (review) =>
    set((s) => ({ reviews: [review, ...s.reviews] })),

  incrementHelpful: (reviewId) =>
    set((s) => ({
      reviews: s.reviews.map((r) =>
        r.id === reviewId ? { ...r, helpfulCount: r.helpfulCount + 1 } : r,
      ),
    })),

  decrementHelpful: (reviewId) =>
    set((s) => ({
      reviews: s.reviews.map((r) =>
        r.id === reviewId ? { ...r, helpfulCount: Math.max(0, r.helpfulCount - 1) } : r,
      ),
    })),

}))
