import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useProfile } from '@/lib/hooks/use-profile'
import { useProfileStore } from '@/lib/stores/profile-store'
import { profileApi } from '@/lib/api/profile'
import { notificationsApi } from '@/lib/api/notifications'

const mockProfile = { name: 'T', email: 'e@e.com', email_verified: true, avatar_url: '', join_date: '', membership: '' }
const mockStats = { stats: [] }
const mockActivity = { activities: [], total: 0 }
const mockSessions = { sessions: [], total: 0 }
const mockNotifs = { notifications: [], total: 0, unread: 0 }

vi.mock('@/lib/api/profile', () => ({
  profileApi: {
    getProfile: vi.fn(),
    getStats: vi.fn(),
    getActivity: vi.fn(),
    getSessions: vi.fn(),
    updateProfile: vi.fn(),
    revokeSession: vi.fn(),
    revokeAllSessions: vi.fn(),
    deleteAccount: vi.fn(),
  },
}))

vi.mock('@/lib/api/notifications', () => ({
  notificationsApi: {
    getNotifications: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
    dismissNotification: vi.fn(),
  },
}))

vi.mock('@/lib/api/auth', () => ({
  authApi: {
    logout: vi.fn(),
  },
}))

vi.mock('@/lib/api/client', () => ({
  default: { post: vi.fn(), get: vi.fn() },
  refreshTokens: vi.fn(),
  isAccessTokenValid: vi.fn(),
  hasStoredTokens: vi.fn(),
  clearTokens: vi.fn(),
}))

describe('useProfile', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useProfileStore.setState({
      user: null, stats: [], activities: [], sessions: [],
      notifications: [], unreadCount: 0, loading: true, initialized: false, error: null,
    })
  })

  it('returns initial state', () => {
    const { result } = renderHook(() => useProfile())
    expect(result.current.user).toBeNull()
    expect(result.current.loading).toBe(true)
    expect(result.current.error).toBeNull()
  })

  describe('initial load effect', () => {
    it('loads profile data from API on mount', async () => {
      vi.mocked(profileApi.getProfile).mockResolvedValue(mockProfile)
      vi.mocked(profileApi.getStats).mockResolvedValue(mockStats)
      vi.mocked(profileApi.getActivity).mockResolvedValue(mockActivity)
      vi.mocked(profileApi.getSessions).mockResolvedValue(mockSessions)
      vi.mocked(notificationsApi.getNotifications).mockResolvedValue(mockNotifs)

      const { result } = renderHook(() => useProfile())
      await new Promise(r => setTimeout(r, 50))

      expect(profileApi.getProfile).toHaveBeenCalled()
      expect(result.current.loading).toBe(false)
      expect(result.current.user?.name).toBe('T')
      expect(useProfileStore.getState().initialized).toBe(true)
    })

    it('handles API errors gracefully', async () => {
      vi.mocked(profileApi.getProfile).mockRejectedValue(new Error('Network error'))

      const { result } = renderHook(() => useProfile())
      await new Promise(r => setTimeout(r, 50))

      expect(result.current.error).toBe('Failed to load profile')
      expect(useProfileStore.getState().initialized).toBe(true)
    })

    it('handles notifications API errors gracefully', async () => {
      vi.mocked(profileApi.getProfile).mockResolvedValue(mockProfile)
      vi.mocked(profileApi.getStats).mockResolvedValue(mockStats)
      vi.mocked(profileApi.getActivity).mockResolvedValue(mockActivity)
      vi.mocked(profileApi.getSessions).mockResolvedValue(mockSessions)
      vi.mocked(notificationsApi.getNotifications).mockRejectedValue(new Error('Fail'))

      const { result } = renderHook(() => useProfile())
      await new Promise(r => setTimeout(r, 50))

      expect(result.current.user?.name).toBe('T')
      expect(useProfileStore.getState().initialized).toBe(true)
    })

    it('loads notifications when API returns them', async () => {
      vi.mocked(profileApi.getProfile).mockResolvedValue(mockProfile)
      vi.mocked(profileApi.getStats).mockResolvedValue(mockStats)
      vi.mocked(profileApi.getActivity).mockResolvedValue(mockActivity)
      vi.mocked(profileApi.getSessions).mockResolvedValue(mockSessions)
      vi.mocked(notificationsApi.getNotifications).mockResolvedValue({
        notifications: [{ id: 'n1', type: 'system', title: 'T', description: 'B', time: '2024-01-01', read: false, group: 'today' }],
        unread: 1,
      })

      const { result } = renderHook(() => useProfile())
      await new Promise(r => setTimeout(r, 50))

      expect(result.current.notifications).toHaveLength(1)
      expect(result.current.unreadCount).toBe(1)
    })

    it('processes stats, activities, and sessions when API returns data', async () => {
      vi.mocked(profileApi.getProfile).mockResolvedValue(mockProfile)
      vi.mocked(profileApi.getStats).mockResolvedValue({
        stats: [{ key: 'books_read', label: 'قراءة', value: 5 }],
      })
      vi.mocked(profileApi.getActivity).mockResolvedValue({
        activities: [{ id: 'a1', action: 'download', description: 'Downloaded book', created_at: '2024-01-01' }],
        total: 1,
      })
      vi.mocked(profileApi.getSessions).mockResolvedValue({
        sessions: [{ id: 's1', device_name: 'Chrome', ip_address: '127.0.0.1', issued_at: '2024-01-01', expires_at: '2025-01-01', is_active: true }],
        total: 1,
      })
      vi.mocked(notificationsApi.getNotifications).mockResolvedValue(mockNotifs)

      const { result } = renderHook(() => useProfile())
      await new Promise(r => setTimeout(r, 50))

      expect(result.current.stats).toHaveLength(1)
      expect(result.current.stats[0].label).toBe('قراءة')
      expect(result.current.activities).toHaveLength(1)
      expect(result.current.activities[0].title).toBe('Downloaded book')
      expect(result.current.sessions).toHaveLength(1)
      expect(result.current.sessions[0].device).toBe('Chrome')
    })

    it('handles empty API responses for stats, activities, sessions, notifications', async () => {
      vi.mocked(profileApi.getProfile).mockResolvedValue(mockProfile)
      vi.mocked(profileApi.getStats).mockResolvedValue({ stats: [] })
      vi.mocked(profileApi.getActivity).mockResolvedValue({ activities: [], total: 0 })
      vi.mocked(profileApi.getSessions).mockResolvedValue({ sessions: [], total: 0 })
      vi.mocked(notificationsApi.getNotifications).mockResolvedValue({ notifications: [], unread: 0 })

      const { result } = renderHook(() => useProfile())
      await new Promise(r => setTimeout(r, 50))

      expect(result.current.user?.name).toBe('T')
      expect(result.current.stats).toHaveLength(0)
      expect(result.current.activities).toHaveLength(0)
      expect(result.current.sessions).toHaveLength(0)
      expect(result.current.notifications).toHaveLength(0)
    })
  })

  describe('actions', () => {
    beforeEach(() => {
      useProfileStore.setState({ initialized: true })
      vi.mocked(profileApi.getProfile).mockResolvedValue(mockProfile)
      vi.mocked(profileApi.getStats).mockResolvedValue(mockStats)
      vi.mocked(profileApi.getActivity).mockResolvedValue(mockActivity)
      vi.mocked(profileApi.getSessions).mockResolvedValue(mockSessions)
      vi.mocked(notificationsApi.getNotifications).mockResolvedValue(mockNotifs)
    })

    it('profile update works', async () => {
      const { result } = renderHook(() => useProfile())
      await new Promise(r => setTimeout(r, 50))

      vi.mocked(profileApi.updateProfile).mockResolvedValue({ name: 'U', email: 'e@e.com', email_verified: true, avatar_url: '', join_date: '', membership: '' })

      await result.current.updateProfile({ name: 'U' })
      expect(result.current.user?.name).toBe('U')
    })

    it('profile update handles null result', async () => {
      const { result } = renderHook(() => useProfile())

      vi.mocked(profileApi.updateProfile).mockResolvedValue(null as any)

      await result.current.updateProfile({ name: 'U' })
      expect(result.current.user).toBeNull()
    })

    it('deleteAccount works', async () => {
      const { result } = renderHook(() => useProfile())
      await result.current.deleteAccount()
      expect(profileApi.deleteAccount).toHaveBeenCalledOnce()
    })

    it('markNotificationRead', async () => {
      useProfileStore.setState({
        notifications: [{ id: 'n1', type: 'system', title: 'T', description: 'B', time: '2024-01-01', read: false, group: 'today' }],
        unreadCount: 1,
      })

      const { result } = renderHook(() => useProfile())
      await result.current.markNotificationRead('n1')
      expect(notificationsApi.markAsRead).toHaveBeenCalledWith('n1')
    })

    it('revokeSession', async () => {
      useProfileStore.setState({
        sessions: [{ id: 's1', device: 'Chrome', browser: 'Chrome', os: 'linux', location: 'NY', lastActive: '2024-01-01', current: true }],
      })

      const { result } = renderHook(() => useProfile())
      await result.current.revokeSession('s1')
      expect(profileApi.revokeSession).toHaveBeenCalledWith('s1')
      expect(result.current.sessions).toHaveLength(0)
    })

    it('revokeAllSessions', async () => {
      useProfileStore.setState({
        sessions: [{ id: 's1', device: 'Chrome', browser: 'Chrome', os: 'linux', location: 'NY', lastActive: '2024-01-01', current: true }],
      })

      const { result } = renderHook(() => useProfile())
      await result.current.revokeAllSessions()
      expect(profileApi.revokeAllSessions).toHaveBeenCalledOnce()
      expect(result.current.sessions).toHaveLength(0)
    })

    it('dismissNotification', async () => {
      useProfileStore.setState({
        notifications: [{ id: 'n1', type: 'system', title: 'T', description: 'B', time: '2024-01-01', read: false, group: 'today' }],
        unreadCount: 1,
      })

      const { result } = renderHook(() => useProfile())
      await result.current.dismissNotification('n1')
      expect(notificationsApi.dismissNotification).toHaveBeenCalledWith('n1')
      expect(result.current.notifications).toHaveLength(0)
    })

    it('markAllNotificationsRead', async () => {
      useProfileStore.setState({
        notifications: [
          { id: 'n1', type: 'system', title: 'T', description: 'B', time: '2024-01-01', read: false, group: 'today' },
          { id: 'n2', type: 'system', title: 'T2', description: 'B2', time: '2024-01-01', read: true, group: 'today' },
        ],
        unreadCount: 1,
      })

      const { result } = renderHook(() => useProfile())
      await result.current.markAllNotificationsRead()
      expect(notificationsApi.markAllAsRead).toHaveBeenCalledOnce()
      expect(result.current.unreadCount).toBe(0)
    })
  })
})
