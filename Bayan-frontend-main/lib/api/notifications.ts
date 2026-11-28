'use client'

import apiClient from './client'
import type { AppNotification, NotificationType, DateGroup, NotificationPreference } from '@/lib/types/notifications'

interface RawNotification {
  id: string
  type: string
  title: string
  body: string
  is_read: boolean
  created_at: string
  payload?: Record<string, string>
}

type NotificationsResponse = {
  notifications: RawNotification[]
  total: number
  unread: number
}

export type PreferencesResponse = {
  preferences: NotificationPreference[]
}

const typeMap: Record<string, NotificationType> = {
  book_available: 'bookFound',
  request_update: 'requestUpdate',
  system: 'system',
  discovery: 'discovery',
  offer: 'offer',
  review: 'review',
}

function dateGroup(dateStr: string): DateGroup {
  const d = new Date(dateStr)
  const now = new Date()
  const diffDays = Math.floor((now.getTime() - d.getTime()) / 86400000)
  if (diffDays === 0) return 'today'
  if (diffDays === 1) return 'yesterday'
  if (diffDays < 7) return 'thisWeek'
  return 'earlier'
}

function toAppNotification(raw: RawNotification): AppNotification {
  return {
    id: raw.id,
    type: typeMap[raw.type] ?? 'system',
    title: raw.title,
    description: raw.body,
    time: raw.created_at,
    read: raw.is_read,
    group: dateGroup(raw.created_at),
  }
}

async function getNotifications(): Promise<{ notifications: AppNotification[]; unread: number }> {
  const response = await apiClient.get<NotificationsResponse>('/users/me/notifications')
  return {
    notifications: response.data.notifications.map(toAppNotification),
    unread: response.data.unread,
  }
}

async function markAsRead(notificationId: string): Promise<void> {
  await apiClient.post(`/users/me/notifications/${notificationId}/read`)
}

async function markAllAsRead(): Promise<void> {
  await apiClient.post('/users/me/notifications/read-all')
}

async function dismissNotification(notificationId: string): Promise<void> {
  await apiClient.delete(`/users/me/notifications/${notificationId}`)
}

async function getPreferences(): Promise<NotificationPreference[]> {
  const response = await apiClient.get<PreferencesResponse>('/users/me/notification-preferences')
  return response.data.preferences
}

async function updatePreference(type: string, enabled: boolean): Promise<void> {
  await apiClient.put('/users/me/notification-preferences', { type, enabled })
}

export const notificationsApi = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  dismissNotification,
  getPreferences,
  updatePreference,
}
