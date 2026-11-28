'use client'

import apiClient from './client'

export interface SubmitBookPayload {
  title: string
  author: string
  description?: string
  tags?: string
  category_id?: number
  file_url: string
  file_size_mb?: number
  license_type: string
  license_url?: string
}

export interface SubmissionOut {
  id: string
  title: string
  author: string
  description?: string
  tags?: string
  category_id?: number
  file_url?: string
  file_size_mb?: number
  license_type?: string
  license_url?: string
  status: 'pending' | 'approved' | 'rejected'
  review_note?: string
  book_id?: number
  created_at?: string
  reviewed_at?: string
}

export interface UploadUrlFileIn {
  filename: string
  size_bytes: number
  content_type: string
}

export interface UploadUrlResultOut {
  filename: string
  object_key: string | null
  upload_url: string | null
  error: string | null
}

export const publishApi = {
  submitBook(payload: SubmitBookPayload) {
    return apiClient.post<SubmissionOut>('/library/submit', payload)
  },

  getMySubmissions(params?: { limit?: number; offset?: number }) {
    return apiClient.get<{ submissions: SubmissionOut[] }>('/library/submissions', { params })
  },

  getUploadUrl(file: { filename: string; size_bytes: number; content_type: string }) {
    return apiClient.post<{ items: UploadUrlResultOut[] }>('/library/upload-url', { files: [file] })
  },
}
