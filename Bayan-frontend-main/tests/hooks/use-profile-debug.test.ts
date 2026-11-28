import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useProfile } from '@/lib/hooks/use-profile'
import { useProfileStore } from '@/lib/stores/profile-store'
import { profileApi } from '@/lib/api/profile'
import { notificationsApi } from '@/lib/api/notifications'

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

describe('useProfile', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useProfileStore.setState({
      user: null, stats: [], activities: [], sessions: [],
      notifications: [], unreadCount: 0, loading: true, initialized: false, error: null,
    })
  })

  it('loads profile data on mount', async () => {
    vi.mocked(profileApi.getProfile).mockResolvedValue({ name: 'T', email: 'e@e.com', email_verified: true, avatar_url: '', join_date: '', membership: '' })
    vi.mocked(profileApi.getStats).mockResolvedValue({ stats: [] })
    vi.mocked(profileApi.getActivity).mockResolvedValue({ activities: [], total: 0 })
    vi.mocked(profileApi.getSessions).mockResolvedValue({ sessions: [], total: 0 })
    vi.mocked(notificationsApi.getNotifications).mockResolvedValue({ notifications: [], unread: 0 })

    const { result } = renderHook(() => useProfile())

    await waitFor(() => {
      expect(profileApi.getProfile).toHaveBeenCalled()
    })

    expect(profileApi.getStats).toHaveBeenCalled()
    expect(profileApi.getActivity).toHaveBeenCalled()
    expect(profileApi.getSessions).toHaveBeenCalled()
    expect(notificationsApi.getNotifications).toHaveBeenCalled()
    expect(result.current.loading).toBe(false)
    expect(result.current.user?.name).toBe('T')
  })
})
