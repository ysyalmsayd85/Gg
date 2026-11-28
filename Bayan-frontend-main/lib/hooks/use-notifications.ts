'use client'

import { useEffect, useCallback, useRef, useState } from 'react'
import { notificationsApi } from '@/lib/api/notifications'
import { getWebSocket } from '@/lib/api/websocket'
import { useAuthStore } from '@/lib/stores/auth-store'
import { loadDev } from '@/lib/utils/load-dev'
const notifFixtures = loadDev<typeof import('@/lib/dev-fixtures/notifications-data')>('notifications-data')
import type { AppNotification } from '@/lib/types/notifications'

const POLL_INTERVAL_MS = 60000

export function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const mountedRef = useRef(false)
  const wsUnsubscribeRef = useRef<(() => void) | null>(null)

  const fetchNotifications = useCallback(async () => {
    try {
      const result = await notificationsApi.getNotifications()
      if (!mountedRef.current) return
      setNotifications(result.notifications)
      setUnreadCount(result.unread)
      setLoading(false)
      setError(null)
    } catch {
      if (!mountedRef.current) return
      setNotifications((prev) => {
        if (prev.length === 0) {
          return notifFixtures?.mockNotifications ?? []
        }
        return prev
      })
      setLoading(false)
    }
  }, [])

  // Try WebSocket for real-time updates; fall back to polling.
  useEffect(() => {
    mountedRef.current = true
    fetchNotifications()

    const userId = useAuthStore.getState().user?.id
    if (userId) {
      const ws = getWebSocket()
      ws.connect(String(userId))

      wsUnsubscribeRef.current = ws.onMessage((data) => {
        if (data.type === 'notification' || data.type === 'new_notification') {
          fetchNotifications()
        }
      })

      // Also poll as fallback if WS is not connected
      intervalRef.current = setInterval(fetchNotifications, POLL_INTERVAL_MS)
    } else {
      // No user — just poll
      intervalRef.current = setInterval(fetchNotifications, POLL_INTERVAL_MS)
    }

    return () => {
      mountedRef.current = false
      if (intervalRef.current) clearInterval(intervalRef.current)
      if (wsUnsubscribeRef.current) wsUnsubscribeRef.current()
    }
  }, [fetchNotifications])

  const markAsRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    )
    setUnreadCount((prev) => Math.max(0, prev - 1))
    try {
      await notificationsApi.markAsRead(id)
    } catch {
      fetchNotifications()
    }
  }, [fetchNotifications])

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    setUnreadCount(0)
    try {
      await notificationsApi.markAllAsRead()
    } catch {
      fetchNotifications()
    }
  }, [fetchNotifications])

  const dismissNotification = useCallback(async (id: string) => {
    let removedRead = false
    setNotifications((prev) => {
      const removed = prev.find((n) => n.id === id)
      removedRead = !!removed && !removed.read
      return prev.filter((n) => n.id !== id)
    })
    if (removedRead) {
      setUnreadCount((prev) => Math.max(0, prev - 1))
    }
    try {
      await notificationsApi.dismissNotification(id)
    } catch {
      fetchNotifications()
    }
  }, [fetchNotifications])

  return {
    notifications,
    unreadCount,
    loading,
    error,
    markAsRead,
    markAllAsRead,
    dismissNotification,
    refresh: fetchNotifications,
  }
}
