'use client'

import apiClient from './client'

export interface RecommendedBookOut {
  id: number
  title: string
  author: string
  category: string
  views: number
  cover_color: {
    from: string
    to: string
  }
}

export interface RecommendationsResponse {
  recommended: RecommendedBookOut[]
}

export type RecommendedBook = {
  id: string
  title: string
  author: string
  category: string
  views: number
  colorFrom: string
  colorTo: string
}

export const recommendationsApi = {
  async get(limit: number = 20): Promise<RecommendedBook[]> {
    const response = await apiClient.get<RecommendationsResponse>('/recommendations', {
      params: { limit },
    })
    return (response.data.recommended ?? []).map((r) => ({
      id: String(r.id),
      title: r.title,
      author: r.author,
      category: r.category,
      views: r.views,
      colorFrom: r.cover_color.from,
      colorTo: r.cover_color.to,
    }))
  },
}