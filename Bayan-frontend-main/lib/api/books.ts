import apiClient from './client'
import type { BookOut, PaginatedResponse, CategoryOut } from '@/lib/types/api'

export interface SearchParams {
  q?: string
  category_id?: number | string
  language?: string
  year_from?: number
  year_to?: number
  page?: number
  page_size?: number
  sort?: string
}

export interface LicenseInfo {
  book_id: number
  license_type: string
  license_url: string | null
}

export interface DownloadReceipt {
  download_url: string
  token: string
  expires_in: number
}

export const booksApi = {
  search(params: SearchParams = {}) {
    return apiClient.get<PaginatedResponse<BookOut>>('/books/search', { params })
  },

  getById(id: number) {
    return apiClient.get<BookOut>(`/books/${id}`)
  },

  getDownloadUrl(id: number) {
    return apiClient.get<DownloadReceipt>(`/books/${id}/download`)
  },

  getLicense(id: number) {
    return apiClient.get<LicenseInfo>(`/books/${id}/license`)
  },

  requestBookFromPage(payload: { book_id?: number; title?: string; author?: string; notes?: string }) {
    return apiClient.post<{ request_id: string; status: string; is_new: boolean }>(
      '/requests',
      payload,
    )
  },

  getCategories() {
    return apiClient.get<CategoryOut[]>('/categories')
  },
}
