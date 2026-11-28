'use client'

import apiClient from './client'

type RawAdminStatsResponse = {
  total_users: number
  total_books: number
  active_requests: number
  pending_requests: number
  total_reviews: number
  books_by_category: Record<string, number>
  requests_by_status: Record<string, number>
  new_users_today: number
  books_added_today: number
}

export type AdminStats = {
  total_users: number
  total_books: number
  total_requests: number
  total_reviews: number
  books_by_category: { category: string; count: number }[]
  requests_by_status: { status: string; count: number }[]
  new_users_today: number
  books_added_today: number
}

export type AdminUser = {
  id: number
  name: string
  email: string
  is_active: boolean
  is_admin: boolean
  created_at: string
  books_count: number
}

export type AdminUsersResponse = {
  users: AdminUser[]
  total: number
}

export type AdminRequestsResponse = {
  requests: {
    id: string
    title: string
    author?: string
    status: string
    user_name: string
    created_at: string
  }[]
  total: number
}

async function getStats(): Promise<AdminStats> {
  const [statsRes, catsRes] = await Promise.allSettled([
    apiClient.get<RawAdminStatsResponse>('/admin/stats'),
    apiClient.get<{ id: number; name: string }[]>('/categories'),
  ])

  if (statsRes.status === 'rejected') throw statsRes.reason
  const raw = statsRes.value.data

  const categoryNames = catsRes.status === 'fulfilled'
    ? Object.fromEntries(catsRes.value.data.map((c) => [String(c.id), c.name]))
    : {}

  const requests_by_status = Object.entries(raw.requests_by_status).map(([status, count]) => ({
    status,
    count,
  }))

  const books_by_category = Object.entries(raw.books_by_category).map(([category, count]) => ({
    category: categoryNames[category] || category,
    count,
  }))

  const total_requests = requests_by_status.reduce((sum, r) => sum + r.count, 0)

  return {
    total_users: raw.total_users,
    total_books: raw.total_books,
    total_requests,
    total_reviews: raw.total_reviews,
    books_by_category,
    requests_by_status,
    new_users_today: raw.new_users_today,
    books_added_today: raw.books_added_today,
  }
}

async function getUsers(page = 1, pageSize = 20): Promise<AdminUsersResponse> {
  const response = await apiClient.get<AdminUsersResponse>('/admin/users', {
    params: { page, page_size: pageSize },
  })
  return response.data
}

async function toggleUserStatus(userId: number): Promise<void> {
  await apiClient.post(`/admin/users/${userId}/toggle-status`)
}

async function toggleAdminRole(userId: number): Promise<void> {
  await apiClient.post(`/admin/users/${userId}/toggle-admin`)
}

async function getRequests(page = 1, pageSize = 20, status?: string): Promise<AdminRequestsResponse> {
  const params: Record<string, string | number> = { page, page_size: pageSize }
  if (status) params.status = status
  const response = await apiClient.get<AdminRequestsResponse>('/admin/requests', {
    params,
  })
  return response.data
}

async function updateRequestStatus(requestId: string, status: string): Promise<void> {
  await apiClient.put(`/admin/requests/${requestId}`, { status })
}

export type AuditEvent = {
  id: string
  action: string
  actor_id: number | null
  actor_name?: string
  timestamp: string
  details?: Record<string, unknown>
}

export type AuditLogResponse = {
  events: AuditEvent[]
  total: number
}

async function getAuditLog(limit = 100): Promise<AuditLogResponse> {
  const response = await apiClient.get<AuditEvent[] | AuditLogResponse>('/admin/audit-log', {
    params: { limit },
  })
  const data = response.data
  if (Array.isArray(data)) {
    return { events: data, total: data.length }
  }
  return data
}

export const adminApi = {
  getStats,
  getUsers,
  toggleUserStatus,
  toggleAdminRole,
  getRequests,
  updateRequestStatus,
  getAuditLog,

  getUploadUrls: (files: { filename: string; size_bytes: number; content_type: string }[]) =>
    apiClient.post<{ items: { filename: string; object_key: string | null; upload_url: string | null; error: string | null }[] }>('/admin/books/upload-urls', { files }),

  createIngestJobs: (items: { object_key: string; filename: string }[]) =>
    apiClient.post<{ jobs: { id: string; object_key: string; original_filename: string; size_bytes: number; status: string; kind: string; error_detail: string | null }[] }>('/admin/books/ingest', { items }),

  getIngestJobs: (params?: { status?: string; page?: number; page_size?: number }) =>
    apiClient.get<{ items: { id: string; object_key: string; original_filename: string; size_bytes: number; status: string; kind: string; parent_job_id: string | null; classification_hint: string | null; extracted_title: string | null; extracted_author: string | null; category_id: number | null; classification_confidence: number | null; book_id: number | null; error_detail: string | null; child_counts: Record<string, number> | null; created_at: string | null; updated_at: string | null }[]; total: number; page: number; page_size: number }>('/admin/books/ingest-jobs', { params }),

  updateIngestJob: (jobId: string, data: { title?: string; author?: string; category_id?: number }) =>
    apiClient.put<{ id: string; book_id: string | null; status: string; message: string }>(`/admin/books/ingest-jobs/${jobId}`, data),

  retryIngestJob: (jobId: string) =>
    apiClient.post(`/admin/books/ingest-jobs/${jobId}/retry`),

  deleteIngestJob: (jobId: string) =>
    apiClient.delete(`/admin/books/ingest-jobs/${jobId}`),

  getContentReports: (params?: { limit?: number; offset?: number }) =>
    apiClient.get<{ reports: { id: string; book_id: number | null; reporter_id: string | null; reason: string; description: string; status: string; resolved_by: string | null; resolution_note: string; created_at: string | null; resolved_at: string | null; target_type: string; target_id: string | null }[] }>('/admin/content-reports', { params }),

  resolveContentReport: (reportId: string, data: { action: string; note: string }) =>
    apiClient.post(`/admin/content-reports/${reportId}/resolve`, data),

  getSubmissions: (params?: { limit?: number; offset?: number }) =>
    apiClient.get<{ submissions: { id: string; title: string; author: string; description: string; tags: string; category_id: number | null; file_url: string; file_size_mb: number; license_type: string; license_url: string | null; status: string; review_note: string; book_id: number | null; created_at: string | null; reviewed_at: string | null }[] }>('/admin/submissions', { params }),

  reviewSubmission: (submissionId: string, data: { action: string; note: string; book_id?: number }) =>
    apiClient.post(`/admin/submissions/${submissionId}/review`, data),
}
