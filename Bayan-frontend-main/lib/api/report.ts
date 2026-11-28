import apiClient from './client'

export interface ReportPayload {
  reason: string
  description?: string
}

export interface ReportOut {
  id: string
  book_id?: number
  reporter_id?: string
  reason: string
  description?: string
  status: string
  resolved_by?: string
  resolution_note?: string
  created_at?: string
  resolved_at?: string
  target_type?: string
  target_id?: string
}

export const reportApi = {
  reportBook(bookId: number, payload: ReportPayload) {
    return apiClient.post<ReportOut>(`/books/${bookId}/report`, payload)
  },

  reportReview(reviewId: string, payload: ReportPayload) {
    return apiClient.post<ReportOut>(`/reviews/${reviewId}/report`, payload)
  },

  getReports(params?: { page?: number; page_size?: number }) {
    return apiClient.get<{ results: ReportOut[]; total: number }>('/reports', { params })
  },
}
