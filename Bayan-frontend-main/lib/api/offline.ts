'use client'

import apiClient from './client'
import { getDeviceId } from '@/lib/utils/device-id'

export type OfflineBookStatus = 'downloading' | 'downloaded' | 'failed'

export interface OfflineBookRecord {
  id: string
  title: string
  author: string
  cover_url?: string
  book_hash?: string
  file_size_mb?: number
  status?: OfflineBookStatus
  device_id?: string
  downloaded_at?: string
  last_opened_at?: string
}

export interface OfflineListResponse {
  downloads: OfflineBookRecord[]
  total: number
}

// Server-side source of truth for the library's Downloads tab: which books the
// backend knows are downloaded for offline reading on this device and their
// delivery metadata (size, status, timestamps). Best-effort — failures fall
// back to local IndexedDB state for the UI.
export const offlineApi = {
  async list(deviceId?: string): Promise<OfflineBookRecord[]> {
    const response = await apiClient.get<OfflineListResponse>('/offline/downloads', {
      params: deviceId ? { device_id: deviceId } : {},
    })
    return response.data.downloads ?? []
  },

  async download(bookId: string, deviceId?: string): Promise<OfflineBookRecord> {
    // DownloadBookBody.device_id is required (min_length=1), so posting an
    // explicit null only turned a missing device identity into a 422 with no
    // usable message. Fail here instead, where the caller can surface it.
    const resolved = deviceId ?? getDeviceId()
    if (!resolved) throw new Error('Cannot download offline: no device identifier available')
    const response = await apiClient.post<OfflineBookRecord>(`/offline/downloads/${bookId}`, {
      device_id: resolved,
    })
    return response.data
  },

  async remove(bookId: string, deviceId?: string): Promise<void> {
    const resolvedDeviceId = deviceId ?? getDeviceId()
    await apiClient.delete(`/offline/downloads/${bookId}`, {
      params: { device_id: resolvedDeviceId ?? '' },
    })
  },

  async markOpened(bookId: string, deviceId?: string): Promise<void> {
    const resolvedDeviceId = deviceId ?? getDeviceId()
    if (!resolvedDeviceId) return
    await apiClient.post(`/offline/downloads/${bookId}/open`, {
      device_id: resolvedDeviceId,
    })
  },
}