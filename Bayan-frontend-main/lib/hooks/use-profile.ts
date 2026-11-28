'use client'

import { useEffect, useCallback, useRef } from 'react'
import { BookOpen, BookDown, Heart, ShoppingCart, MessageSquareText, BookOpenCheck } from 'lucide-react'
import { useProfileStore } from '@/lib/stores/profile-store'
import { useAuthStore } from '@/lib/stores/auth-store'
import { profileApi } from '@/lib/api/profile'
import { notificationsApi } from '@/lib/api/notifications'
import { loadDev } from '@/lib/utils/load-dev'
const isDev = process.env.NODE_ENV === 'development'
const profileFixtures = loadDev<typeof import('@/lib/dev-fixtures/profile-data')>('profile-data')
import type { UserProfile, Stat, ActivityItem, ActivityType, DeviceSession } from '@/lib/types/profile'
import type { ProfileResponse } from '@/lib/api/profile'

function toUserProfile(api: ProfileResponse): UserProfile {
  const membership = typeof api.membership === 'object'
    ? (api.membership as { tenant_id: string; tier: string; limits: Record<string, number> }).tier
    : api.membership
  return {
    name: api.name,
    email: api.email,
    emailVerified: api.email_verified,
    avatarUrl: api.avatar_url || '/placeholder.svg',
    bio: api.bio,
    joinDate: api.join_date,
    membership,
  }
}

function toStat(api: { key: string; label: string; value: number }): Stat {
  return {
    id: api.key,
    label: api.label,
    value: String(api.value),
    icon: BookOpen,
    accent: 'primary',
  }
}

const activityTypeIcons: Record<string, ActivityType> = {
  download: 'download',
  favorite: 'favorite',
  order: 'order',
  review: 'review',
  finished: 'finished',
}

function toActivity(api: { id: string; action: string; description?: string; created_at: string; metadata?: string | Record<string, unknown>; timestamp?: string }): ActivityItem {
  const type = activityTypeIcons[api.action] ?? 'download'
  const iconMap: Record<ActivityType, typeof BookDown> = {
    download: BookDown,
    favorite: Heart,
    order: ShoppingCart,
    review: MessageSquareText,
    finished: BookOpenCheck,
  }
  const metaTitle = typeof api.metadata === 'string'
    ? api.metadata
    : typeof api.metadata === 'object' && api.metadata !== null
      ? JSON.stringify(api.metadata)
      : api.description ?? ''
  return {
    id: api.id,
    type,
    title: metaTitle,
    meta: iconMap[type].name,
    time: api.timestamp ?? api.created_at,
  }
}

function detectOs(userAgent?: string): DeviceSession['os'] {
  const ua = (userAgent || '').toLowerCase()
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ios')) return 'ios'
  if (ua.includes('android')) return 'android'
  if (ua.includes('mac os') || ua.includes('macintosh')) return 'macos'
  if (ua.includes('windows')) return 'windows'
  if (ua.includes('linux') || ua.includes('x11')) return 'linux'
  return 'unknown'
}

function toSession(api: {
  id: string
  device_name?: string
  ip_address?: string
  user_agent?: string
  session_id?: string
  issued_at: string
  expires_at: string
  is_active: boolean
}): DeviceSession {
  // T3.7: derive real values from backend metadata. The backend is the source
  // of truth — we never fabricate os/location. Fields the backend does not
  // provide are left empty and the UI hides them (see SessionsScreen).
  const ua = api.user_agent || ''
  return {
    id: api.session_id ?? api.id,
    device: api.device_name || ua || 'Unknown device',
    browser: api.device_name || (ua ? ua.split(' ').slice(-1)[0] : 'Unknown'),
    os: detectOs(ua),
    // Location is not returned by the current API; omit rather than fake it.
    location: '',
    lastActive: api.issued_at,
    current: api.is_active,
  }
}

function useProfileStoreActions() {
  return {
    setLoading: useProfileStore((s) => s.setLoading),
    setError: useProfileStore((s) => s.setError),
    setUser: useProfileStore((s) => s.setUser),
    setStats: useProfileStore((s) => s.setStats),
    setActivities: useProfileStore((s) => s.setActivities),
    setSessions: useProfileStore((s) => s.setSessions),
    setNotifications: useProfileStore((s) => s.setNotifications),
    setUnreadCount: useProfileStore((s) => s.setUnreadCount),
    setInitialized: useProfileStore((s) => s.setInitialized),
    removeNotification: useProfileStore((s) => s.removeNotification),
    markNotificationRead: useProfileStore((s) => s.markNotificationRead),
    markAllRead: useProfileStore((s) => s.markAllRead),
    removeSession: useProfileStore((s) => s.removeSession),
    clearSessions: useProfileStore((s) => s.clearSessions),
  }
}

export function useProfile() {
  const user = useProfileStore((s) => s.user)
  const stats = useProfileStore((s) => s.stats)
  const activities = useProfileStore((s) => s.activities)
  const sessions = useProfileStore((s) => s.sessions)
  const notifications = useProfileStore((s) => s.notifications)
  const unreadCount = useProfileStore((s) => s.unreadCount)
  const loading = useProfileStore((s) => s.loading)
  const error = useProfileStore((s) => s.error)
  const {
    setLoading, setError, setUser, setStats, setActivities,
    setSessions, setNotifications, setUnreadCount, setInitialized,
    removeNotification, markNotificationRead: markReadAction,
    markAllRead, removeSession, clearSessions,
  } = useProfileStoreActions()

  const loadedRef = useRef(false)

  useEffect(() => {
    if (loadedRef.current) return
    loadedRef.current = true

    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)

      try {
        const [userRes, statsRes, activityRes, sessionsRes] = await Promise.all([
          profileApi.getProfile(),
          profileApi.getStats(),
          profileApi.getActivity(),
          profileApi.getSessions(),
        ])
        if (cancelled) return

        if (userRes) setUser(toUserProfile(userRes))
        if (statsRes.stats?.length > 0) setStats(statsRes.stats.map(toStat))
        if (activityRes.activities?.length > 0) setActivities(activityRes.activities.map(toActivity))
        if (sessionsRes.sessions?.length > 0) setSessions(sessionsRes.sessions.map(toSession))
      } catch {
        if (cancelled) return
        setUser((isDev && profileFixtures ? profileFixtures.mockUser : {}) as UserProfile)
        setStats(isDev && profileFixtures ? profileFixtures.mockStats : [])
        setActivities(isDev && profileFixtures ? profileFixtures.mockActivities : [])
        setSessions(isDev && profileFixtures ? profileFixtures.mockSessions : [])
        setError('Failed to load profile')
      }

      try {
        const result = await notificationsApi.getNotifications()
        if (!cancelled) {
          setNotifications(result.notifications)
          setUnreadCount(result.unread)
        }
      } catch {
        if (cancelled) return
      }

      if (!cancelled) {
        setLoading(false)
        setInitialized(true)
      }
    }

    load()
    return () => { cancelled = true }
  }, [setLoading, setError, setUser, setStats, setActivities, setSessions, setNotifications, setUnreadCount, setInitialized])

  const updateProfile = useCallback(
    async (data: { name?: string; avatar_url?: string; bio?: string }) => {
      const result = await profileApi.updateProfile(data)
      if (result) {
        const currentUser = useProfileStore.getState().user
        const updated = toUserProfile(result)
        setUser({
          ...(currentUser || {}),
          ...updated,
          email: currentUser?.email ?? updated.email,
          emailVerified: currentUser?.emailVerified ?? updated.emailVerified,
          joinDate: currentUser?.joinDate ?? updated.joinDate,
          membership: currentUser?.membership ?? updated.membership,
        } as UserProfile)
      }
    },
    [setUser],
  )

  const markNotificationRead = useCallback(
    async (id: string) => {
      markReadAction(id)
      await notificationsApi.markAsRead(id)
    },
    [markReadAction],
  )

  const markAllNotificationsRead = useCallback(async () => {
    markAllRead()
    await notificationsApi.markAllAsRead()
  }, [markAllRead])

  const dismissNotification = useCallback(
    async (id: string) => {
      removeNotification(id)
      await notificationsApi.dismissNotification(id)
    },
    [removeNotification],
  )

  const revokeSession = useCallback(
    async (id: string) => {
      removeSession(id)
      await profileApi.revokeSession(id)
    },
    [removeSession],
  )

  const revokeAllSessions = useCallback(async () => {
    clearSessions()
    await profileApi.revokeAllSessions()
  }, [clearSessions])

  const deleteAccount = useCallback(async (password?: string) => {
    // 3.5: propagate failures upstream so the UI can surface the real error
    // instead of silently closing. FP-7.4: the collected password is forwarded
    // in the DELETE body (advisory — the backend may also authorize via session).
    await profileApi.deleteAccount(password)
    useAuthStore.getState().logout()
  }, [])

  return {
    user,
    stats,
    activities,
    sessions,
    notifications,
    unreadCount,
    loading,
    error,
    updateProfile,
    markNotificationRead,
    markAllNotificationsRead,
    dismissNotification,
    revokeSession,
    revokeAllSessions,
    deleteAccount,
  }
}
