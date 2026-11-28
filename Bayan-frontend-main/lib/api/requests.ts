'use client'

import apiClient from './client'

export type RequestsResponse = {
  requests: BookRequest[]
  total: number
}

export type BookRequest = {
  request_id: string
  book_id?: number
  title: string
  author?: string
  notes?: string
  status: string
  is_new?: boolean
  created_at?: string
  requested_at?: string
  /** 0–100 search progress, when the backend surfaces it */
  progress?: number
  /** human-readable ETA, when the backend surfaces it */
  estimated_time_remaining?: string
}

export type CreateRequestPayload = {
  book_id?: number
  title: string
  author?: string
  notes?: string
}

async function getRequests(): Promise<RequestsResponse> {
  const response = await apiClient.get<RequestsResponse>('/requests')
  return response.data
}

async function createRequest(data: CreateRequestPayload): Promise<BookRequest> {
  const response = await apiClient.post<BookRequest>('/requests', data)
  return response.data
}

async function deleteRequest(requestId: string): Promise<void> {
  await apiClient.delete(`/requests/${requestId}`)
}

export const requestsApi = {
  getRequests,
  createRequest,
  deleteRequest,
}
