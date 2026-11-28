'use client'

import { useCallback, useEffect, useState } from 'react'
import { reviewsApi, type ReviewOut } from '@/lib/api/reviews'
import type { Review } from '@/components/reviews/review-list'
import { useLanguage } from '@/lib/hooks/use-language'

function toReview(r: ReviewOut, anonymousLabel: string): Review {
  return {
    id: r.id,
    user_id: r.user_id,
    name: anonymousLabel,
    avatar: '/placeholder.svg',
    rating: r.rating,
    date: r.created_at,
    text: r.text || '',
    helpfulCount: r.helpful_count,
  }
}

export function useBookReviews(bookId: string) {
  const { t } = useLanguage()
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const numId = parseInt(bookId, 10)

  useEffect(() => {
    if (isNaN(numId)) {
      setLoading(false)
      return
    }

    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const apiReviews = await reviewsApi.getByBookId(numId)
        if (!cancelled) {
          setReviews(apiReviews.map((r) => toReview(r, t('reviews.anonymous_user'))))
        }
      } catch {
        if (!cancelled) {
          setError(t('reviews.load_error'))
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numId])

  const submit = useCallback(
    async (data: { rating: number; text: string; book_id: string }) => {
      setSubmitting(true)
      try {
        const created = await reviewsApi.createReview(data)
        // Show the new review immediately without a reload.
        setReviews((prev) => [toReview(created, t('reviews.anonymous_user')), ...prev])
        return created
      } finally {
        setSubmitting(false)
      }
    },
    [t],
  )

  const helpful = useCallback(
    async (reviewId: string) => {
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId ? { ...r, helpfulCount: r.helpfulCount + 1 } : r,
        ),
      )
      try {
        await reviewsApi.markHelpful(reviewId)
      } catch (e) {
        setReviews((prev) =>
          prev.map((r) =>
            r.id === reviewId
              ? { ...r, helpfulCount: Math.max(0, r.helpfulCount - 1) }
              : r,
          ),
        )
        throw e
      }
    },
    [],
  )

  return { reviews, loading, error, submitting, submit, helpful }
}
