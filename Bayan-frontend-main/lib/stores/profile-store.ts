'use client'

import { create } from 'zustand'
import type { UserProfile, Stat, ActivityItem, DeviceSession } from '@/lib/types/profile'
import type { AppNotification } from '@/lib/types/notifications'

export interface ProfileStore {
  user: UserProfile | null
  stats: Stat[]
  activities: ActivityItem[]
  sessions: DeviceSession[]
  notifications: AppNotification[]
  unreadCount: number
  loading: boolean
  initialized: boolean
  error: string | null

  setUser: (user: UserProfile | null) => void
  setStats: (stats: Stat[]) => void
  setActivities: (activities: ActivityItem[]) => void
  setSessions: (sessions: DeviceSession[]) => void
  setNotifications: (notifications: AppNotification[]) => void
  setUnreadCount: (count: number) => void
  setLoading: (loading: boolean) => void
  setInitialized: (v: boolean) => void
  setError: (e: string | null) => void

  removeNotification: (id: string) => void
  markNotificationRead: (id: string) => void
  markAllRead: () => void
  removeSession: (id: string) => void
  clearSessions: () => void
}

export const useProfileStore = create<ProfileStore>((set) => ({
  user: null,
  stats: [],
  activities: [],
  sessions: [],
  notifications: [],
  unreadCount: 0,
  loading: true,
  initialized: false,
  error: null,

  setUser: (user) => set((s) => ({
    user: s.user ? { ...s.user, ...user } : user,
  })),
  setStats: (stats) => set({ stats }),
  setActivities: (activities) => set({ activities }),
  setSessions: (sessions) => set({ sessions }),
  setNotifications: (notifications) => set({ notifications }),
  setUnreadCount: (unreadCount) => set({ unreadCount }),
  setLoading: (loading) => set({ loading }),
  setInitialized: (v) => set({ initialized: v }),
  setError: (e) => set({ error: e }),

  removeNotification: (id) =>
    set((s) => {
      const notifications = s.notifications.filter((n) => n.id !== id)
      const unreadCount = notifications.filter((n) => !n.read).length
      return { notifications, unreadCount }
    }),

  markNotificationRead: (id) =>
    set((s) => {
      const notifications = s.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n,
      )
      const unreadCount = notifications.filter((n) => !n.read).length
      return { notifications, unreadCount }
    }),

  markAllRead: () =>
    set((s) => ({
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
      unreadCount: 0,
    })),

  removeSession: (id) =>
    set((s) => ({ sessions: s.sessions.filter((sess) => sess.id !== id) })),

  clearSessions: () => set({ sessions: [] }),
}))
