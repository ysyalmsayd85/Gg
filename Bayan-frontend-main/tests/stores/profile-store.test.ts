import { describe, it, expect, beforeEach } from 'vitest'
import { useProfileStore } from '@/lib/stores/profile-store'

describe('profile-store', () => {
  const notification = (id: string, read = false) => ({
    id,
    type: 'system' as const,
    title: 'Notif',
    description: 'Message',
    time: new Date().toISOString(),
    read,
    group: 'today' as const,
  })

  const session = (id: string) => ({
    id,
    device: 'Chrome',
    browser: 'Chrome',
    os: 'linux' as const,
    location: 'NY',
    lastActive: new Date().toISOString(),
    current: true,
  })

  beforeEach(() => {
    useProfileStore.setState({
      user: null,
      stats: [],
      activities: [],
      sessions: [],
      notifications: [],
      unreadCount: 0,
      loading: true,
      initialized: false,
      error: null,
    })
  })

  it('setUser sets user', () => {
    const u = { id: 'u1', name: 'A', email: 'a@b.com', avatarUrl: '', membership: 'FREE', joinDate: '2024-01-01', emailVerified: true }
    useProfileStore.getState().setUser(u)
    expect(useProfileStore.getState().user?.name).toBe('A')
  })

  it('setStats sets stats', () => {
    const stats = [{ id: 'books', label: 'Books', value: '10', icon: 'BookOpen' as any, accent: 'primary' as const }]
    useProfileStore.getState().setStats(stats)
    expect(useProfileStore.getState().stats).toHaveLength(1)
  })

  it('removeNotification removes by id and updates unread', () => {
    useProfileStore.getState().setNotifications([notification('n1', false), notification('n2', true)])
    useProfileStore.getState().setUnreadCount(1)

    useProfileStore.getState().removeNotification('n1')

    expect(useProfileStore.getState().notifications).toHaveLength(1)
    expect(useProfileStore.getState().notifications[0].id).toBe('n2')
    expect(useProfileStore.getState().unreadCount).toBe(0)
  })

  it('markNotificationRead flips read flag and decrements unread', () => {
    useProfileStore.getState().setNotifications([notification('n1', false), notification('n2', false)])
    useProfileStore.getState().setUnreadCount(2)

    useProfileStore.getState().markNotificationRead('n1')

    const state = useProfileStore.getState()
    expect(state.notifications[0].read).toBe(true)
    expect(state.unreadCount).toBe(1)
  })

  it('markAllRead marks all and sets unread to 0', () => {
    useProfileStore.getState().setNotifications([notification('n1', false), notification('n2', true)])
    useProfileStore.getState().setUnreadCount(1)

    useProfileStore.getState().markAllRead()

    expect(useProfileStore.getState().notifications.every((n) => n.read)).toBe(true)
    expect(useProfileStore.getState().unreadCount).toBe(0)
  })

  it('removeSession removes by id', () => {
    useProfileStore.getState().setSessions([session('s1'), session('s2')])

    useProfileStore.getState().removeSession('s1')

    expect(useProfileStore.getState().sessions).toHaveLength(1)
    expect(useProfileStore.getState().sessions[0].id).toBe('s2')
  })

  it('clearSessions empties sessions', () => {
    useProfileStore.getState().setSessions([session('s1')])
    useProfileStore.getState().clearSessions()
    expect(useProfileStore.getState().sessions).toHaveLength(0)
  })

  it('setActivities sets activities', () => {
    useProfileStore.getState().setActivities([{ id: 'a1', type: 'download', title: 'Downloaded', meta: 'book', time: '' }])
    expect(useProfileStore.getState().activities).toHaveLength(1)
  })

  it('setLoading updates loading', () => {
    useProfileStore.getState().setLoading(false)
    expect(useProfileStore.getState().loading).toBe(false)
  })

  it('setInitialized updates initialized', () => {
    useProfileStore.getState().setInitialized(true)
    expect(useProfileStore.getState().initialized).toBe(true)
  })

  it('setError updates error', () => {
    useProfileStore.getState().setError('Something went wrong')
    expect(useProfileStore.getState().error).toBe('Something went wrong')
  })
})
