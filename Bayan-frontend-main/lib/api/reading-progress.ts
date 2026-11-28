'use client'

import apiClient from './client'

export interface ReadingProgressRecord {
  book_id: string
  page: number
  total_pages?: number
  percent?: number
  updated_at: string
}

export type ReadingProgressPayload = {
  page: number
  total_pages?: number
  percent?: number
}

type RawRecord = {
  book_id: string | number
  page: number
  total_pages?: number
  percent?: number
  updated_at?: string
  updatedAt?: string
}

function mapRecord(raw: RawRecord): ReadingProgressRecord {
  return {
    book_id: String(raw.book_id),
    page: raw.page,
    total_pages: raw.total_pages,
    percent: raw.percent,
    updated_at: raw.updated_at ?? raw.updatedAt ?? '',
  }
}

async function putReadingProgress(bookId: string, data: ReadingProgressPayload): Promise<ReadingProgressRecord> {
  const response = await apiClient.put<RawRecord>(`/users/me/reading-progress/${bookId}`, data)
  return mapRecord(response.data)
}

// Returns null when the server holds no saved position for the book yet (404)
// or when the endpoint itself does not exist yet (contract pending).
async function getReadingProgress(bookId: string): Promise<ReadingProgressRecord | null> {
  try {
    const response = await apiClient.get<RawRecord>(`/users/me/reading-progress/${bookId}`)
    if (!response.data || typeof response.data.page !== 'number') return null
    return mapRecord(response.data)
  } catch (error) {
    if (isNotFound(error)) return null
    throw error
  }
}

async function getAllReadingProgress(): Promise<ReadingProgressRecord[]> {
  const response = await apiClient.get<{ records?: RawRecord[]; total?: number } | RawRecord[]>(
    '/users/me/reading-progress',
  )
  const data = response.data
  const records = Array.isArray(data) ? data : (data.records ?? [])
  return records.map(mapRecord)
}

function isNotFound(error: unknown): boolean {
  return !!error && typeof error === 'object' && 'status' in error && (error as { status?: number }).status === 404
}

export const readingProgressApi = {
  put: putReadingProgress,
  get: getReadingProgress,
  getAll: getAllReadingProgress,
}
