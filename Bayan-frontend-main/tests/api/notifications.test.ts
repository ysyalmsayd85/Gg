import { describe, it, expect, vi, beforeEach } from 'vitest'
import { notificationsApi } from '@/lib/api/notifications'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

describe('notificationsApi', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('getNotifications transforms raw to AppNotification with grouping', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({
      data: {
        notifications: [
          { id: 'n1', type: 'book_available', title: 'Available', body: 'Body', is_read: false, created_at: new Date().toISOString() },
          { id: 'n2', type: 'unknown_type', title: 'Unknown', body: 'Body', is_read: true, created_at: '2024-01-01T00:00:00Z' },
        ],
        total: 2, unread: 1,
      },
    })

    const result = await notificationsApi.getNotifications()

    expect(result.unread).toBe(1)
    expect(result.notifications).toHaveLength(2)
    expect(result.notifications[0].type).toBe('bookFound')
    expect(result.notifications[0].read).toBe(false)
    expect(result.notifications[0].group).toBe('today')
    expect(result.notifications[1].type).toBe('system')
    expect(result.notifications[1].read).toBe(true)
    expect(result.notifications[1].group).toBe('earlier')
  })

  it('markAsRead calls POST /users/me/notifications/{id}/read', async () => {
    await notificationsApi.markAsRead('n1')
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/users/me/notifications/n1/read')
  })

  it('markAllAsRead calls POST /users/me/notifications/read-all', async () => {
    await notificationsApi.markAllAsRead()
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/users/me/notifications/read-all')
  })

  it('dismissNotification calls DELETE', async () => {
    await notificationsApi.dismissNotification('n1')
    expect(vi.mocked(apiClient.delete)).toHaveBeenCalledWith('/users/me/notifications/n1')
  })

  it('getPreferences calls GET', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { preferences: [] } })
    const result = await notificationsApi.getPreferences()
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/users/me/notification-preferences')
    expect(result).toEqual([])
  })

  it('updatePreference calls PUT', async () => {
    await notificationsApi.updatePreference('book_available', false)
    expect(vi.mocked(apiClient.put)).toHaveBeenCalledWith('/users/me/notification-preferences', { type: 'book_available', enabled: false })
  })
})
