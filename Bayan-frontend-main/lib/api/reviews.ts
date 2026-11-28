'use client'

import apiClient from './client'

export type ReviewOut = {
  id: string
  user_id?: string
  book_id?: string
  rating: number
  text?: string
  helpful_count: number
  created_at: string
}

export type ReviewsResponse = {
  reviews: ReviewOut[]
  total: number
}

async function getReviews(): Promise<ReviewOut[]> {
  const response = await apiClient.get<ReviewsResponse>('/reviews', { params: { user: 'me' } })
  return response.data.reviews
}

async function createReview(data: { rating: number; text: string; book_id: string }): Promise<ReviewOut> {
  const response = await apiClient.post<ReviewOut>('/reviews', data)
  return response.data
}

async function markHelpful(reviewId: string): Promise<void> {
  await apiClient.post(`/reviews/${reviewId}/helpful`)
}

async function getByBookId(bookId: number): Promise<ReviewOut[]> {
  const response = await apiClient.get<ReviewsResponse>(`/books/${bookId}/reviews`)
  return response.data.reviews
}

async function deleteReview(reviewId: string): Promise<void> {
  await apiClient.delete(`/reviews/${reviewId}`)
}

export const reviewsApi = {
  getReviews,
  createReview,
  markHelpful,
  getByBookId,
  deleteReview,
}
