'use client'

import { useEffect, useCallback } from 'react'
import { useReviewStore, computeDistribution } from '@/lib/stores/review-store'
import { reviewsApi } from '@/lib/api/reviews'
import { booksApi } from '@/lib/api/books'
import { useLanguage } from '@/lib/hooks/use-language'
import { useAuthStore } from '@/lib/stores/auth-store'
import { loadDev } from '@/lib/utils/load-dev'
const reviewFixtures = loadDev<typeof import('@/lib/dev-fixtures/reviews-data')>('reviews-data')

function toReview(
  r: import('@/lib/api/reviews').ReviewOut,
  authorName: string,
  bookTitle = '',
): import('@/components/reviews/review-list').Review {
  return {
    id: r.id,
    user_id: r.user_id,
    // GET /reviews?user=me returns the signed-in user's own reviews, so the
    // author is always "me" — the API carries no display name, and rendering
    // '' here put an empty <h4> on every card of the live-stack page.
    name: authorName,
    avatar: '/placeholder.svg',
    rating: r.rating,
    date: r.created_at,
    text: r.text || '',
    helpfulCount: r.helpful_count,
    book_id: r.book_id,
    book_title: bookTitle,
  }
}

function fixtureToReview(r: import('@/lib/dev-fixtures/reviews-data').Review): import('@/components/reviews/review-list').Review {
  return {
    id: r.id,
    name: r.name,
    avatar: r.avatar || '/placeholder.svg',
    rating: r.rating,
    date: r.date,
    text: r.text,
    helpfulCount: r.helpfulCount,
  }
}

// Book titles for the review list, resolved once per book id. The review API
// carries only book_id, so without this every card on /reviews was anonymous
// text with no indication of which book it referred to.
const bookTitleCache = new Map<string, string>()

async function resolveBookTitles(bookIds: (string | undefined)[]): Promise<Map<string, string>> {
  const titles = new Map<string, string>(bookTitleCache)
  const missing = [...new Set(bookIds.filter((id): id is string => !!id && !titles.has(id)))]
  if (missing.length === 0) return titles
  await Promise.all(
    missing.map(async (id) => {
      try {
        const res = await booksApi.getById(Number(id))
        const title = res.data?.title
        if (title) {
          titles.set(id, title)
          bookTitleCache.set(id, title)
        }
      } catch {
        // A book that no longer resolves must not fail the whole list — the
        // card falls back to its id.
      }
    }),
  )
  return titles
}

export function useReviews() {
  const { t } = useLanguage()
  const userName = useAuthStore((s) => s.user?.display_name)
  const reviews = useReviewStore((s) => s.reviews)
  const loading = useReviewStore((s) => s.loading)
  const initialized = useReviewStore((s) => s.initialized)
  const error = useReviewStore((s) => s.error)
  const setReviews = useReviewStore((s) => s.setReviews)
  const setLoading = useReviewStore((s) => s.setLoading)
  const setError = useReviewStore((s) => s.setError)
  const setInitialized = useReviewStore((s) => s.setInitialized)
  const incrementHelpful = useReviewStore((s) => s.incrementHelpful)
  const decrementHelpful = useReviewStore((s) => s.decrementHelpful)
  const addReview = useReviewStore((s) => s.addReview)

  // "Me" is the only possible author on this page, and the API sends no name,
  // so fall back to the existing anonymous copy rather than an empty <h4>.
  const authorName = userName || t('reviews.anonymous_user')

  useEffect(() => {
    if (initialized) return

    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const apiReviews = await reviewsApi.getReviews()
        const titles = await resolveBookTitles(apiReviews.map((r) => r.book_id))
        if (cancelled) return
        setReviews(
          apiReviews.map((r) => toReview(r, authorName, r.book_id ? titles.get(r.book_id) : undefined)),
        )
      } catch {
        if (cancelled) return
        setError(t('reviews.load_error'))
        setReviews((reviewFixtures ? reviewFixtures.mockReviews : []).map(fixtureToReview))
      } finally {
        if (!cancelled) {
          setLoading(false)
          setInitialized(true)
        }
      }
    }

    load()
    return () => { cancelled = true }
  }, [initialized, setReviews, setLoading, setError, setInitialized, authorName, t])

  const onSubmit = useCallback(
    async (data: { rating: number; text: string; book_id: string }) => {
      const created = await reviewsApi.createReview(data)
      let title = ''
      try {
        const res = await booksApi.getById(Number(data.book_id))
        title = res.data?.title || ''
      } catch {
        // Title is decoration here; the review still renders with its id.
      }
      addReview(toReview(created, authorName, title))
    },
    [addReview, authorName],
  )

  const onHelpful = useCallback(
    async (reviewId: string) => {
      incrementHelpful(reviewId)
      try {
        await reviewsApi.markHelpful(reviewId)
      } catch (e) {
        // Roll back the optimistic count so the UI never shows a phantom +1.
        decrementHelpful(reviewId)
        throw e
      }
    },
    [incrementHelpful, decrementHelpful],
  )

  const onDelete = useCallback(
    async (reviewId: string) => {
      await reviewsApi.deleteReview(reviewId)
      setReviews(useReviewStore.getState().reviews.filter((r) => r.id !== reviewId))
    },
    [setReviews],
  )

  const distribution = computeDistribution(reviews)

  return {
    reviews,
    distribution,
    loading,
    error,
    onSubmit,
    onHelpful,
    onDelete,
  }
}
