import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'

const mockGetNotifications = vi.fn()
const mockMarkAsRead = vi.fn()
const mockMarkAllAsRead = vi.fn()
const mockDismiss = vi.fn()

vi.mock('@/lib/api/notifications', () => ({
  notificationsApi: {
    getNotifications: (...args: any[]) => mockGetNotifications(...args),
    markAsRead: (...args: any[]) => mockMarkAsRead(...args),
    markAllAsRead: (...args: any[]) => mockMarkAllAsRead(...args),
    dismissNotification: (...args: any[]) => mockDismiss(...args),
  },
}))

vi.mock('@/lib/dev-fixtures/notifications-data', () => ({
  mockNotifications: [{ id: 'fix-1', title: 'Fixture', read: false }],
}))

import { useNotifications } from '@/lib/hooks/use-notifications'

describe('useNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetNotifications.mockResolvedValue({
      notifications: [{ id: 'n1', title: 'Hello', read: false }],
      unread: 1,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('fetches notifications on mount', async () => {
    const { result } = renderHook(() => useNotifications())
    await waitFor(() => {
      expect(result.current.notifications).toHaveLength(1)
    })
    expect(result.current.notifications[0].title).toBe('Hello')
    expect(result.current.unreadCount).toBe(1)
    expect(result.current.loading).toBe(false)
  })

  it('sets loading to false on error and falls back to fixtures', async () => {
    mockGetNotifications.mockRejectedValue(new Error('Network error'))
    const { result } = renderHook(() => useNotifications())
    await waitFor(() => {
      expect(result.current.loading).toBe(false)
    })
    expect(result.current.error).toBeNull()
  })

  it('marks a notification as read', async () => {
    mockGetNotifications.mockResolvedValue({
      notifications: [{ id: 'n1', title: 'Test', read: false }],
      unread: 1,
    })
    const { result } = renderHook(() => useNotifications())
    await waitFor(() => {
      expect(result.current.notifications).toHaveLength(1)
    })
    await act(async () => {
      await result.current.markAsRead('n1')
    })
    expect(result.current.notifications[0].read).toBe(true)
    expect(result.current.unreadCount).toBe(0)
    expect(mockMarkAsRead).toHaveBeenCalledWith('n1')
  })

  it('marks all notifications as read', async () => {
    mockGetNotifications.mockResolvedValue({
      notifications: [
        { id: 'n1', title: 'Test 1', read: false },
        { id: 'n2', title: 'Test 2', read: false },
      ],
      unread: 2,
    })
    const { result } = renderHook(() => useNotifications())
    await waitFor(() => {
      expect(result.current.notifications).toHaveLength(2)
    })
    await act(async () => {
      await result.current.markAllAsRead()
    })
    expect(result.current.notifications.every((n) => n.read)).toBe(true)
    expect(result.current.unreadCount).toBe(0)
    expect(mockMarkAllAsRead).toHaveBeenCalled()
  })

  it('dismisses a notification', async () => {
    mockGetNotifications.mockResolvedValue({
      notifications: [
        { id: 'n1', title: 'Test 1', read: false },
        { id: 'n2', title: 'Test 2', read: true },
      ],
      unread: 1,
    })
    const { result } = renderHook(() => useNotifications())
    await waitFor(() => {
      expect(result.current.notifications).toHaveLength(2)
    })
    await act(async () => {
      await result.current.dismissNotification('n1')
    })
    expect(result.current.notifications).toHaveLength(1)
    expect(result.current.notifications[0].id).toBe('n2')
    expect(mockDismiss).toHaveBeenCalledWith('n1')
  })

  it('dismissing a read notification does not decrement unread', async () => {
    mockGetNotifications.mockResolvedValue({
      notifications: [
        { id: 'n1', title: 'Test 1', read: true },
        { id: 'n2', title: 'Test 2', read: false },
      ],
      unread: 1,
    })
    const { result } = renderHook(() => useNotifications())
    await waitFor(() => {
      expect(result.current.notifications).toHaveLength(2)
    })
    await act(async () => {
      await result.current.dismissNotification('n1')
    })
    expect(result.current.notifications).toHaveLength(1)
    expect(result.current.unreadCount).toBe(1)
  })

  it('refetches on markAsRead error', async () => {
    mockGetNotifications.mockResolvedValue({
      notifications: [{ id: 'n1', title: 'Test', read: false }],
      unread: 1,
    })
    mockMarkAsRead.mockRejectedValue(new Error('API error'))
    const { result } = renderHook(() => useNotifications())
    await waitFor(() => {
      expect(result.current.notifications).toHaveLength(1)
    })
    await act(async () => {
      await result.current.markAsRead('n1')
    })
    expect(mockMarkAsRead).toHaveBeenCalledWith('n1')
    expect(mockGetNotifications).toHaveBeenCalledTimes(2)
  })

  it('refetches on dismiss error', async () => {
    mockGetNotifications.mockResolvedValue({
      notifications: [{ id: 'n1', title: 'Test', read: false }],
      unread: 1,
    })
    mockDismiss.mockRejectedValue(new Error('API error'))
    const { result } = renderHook(() => useNotifications())
    await waitFor(() => {
      expect(result.current.notifications).toHaveLength(1)
    })
    await act(async () => {
      await result.current.dismissNotification('n1')
    })
    expect(mockDismiss).toHaveBeenCalledWith('n1')
    expect(mockGetNotifications).toHaveBeenCalledTimes(2)
  })

  it('refetches on markAllAsRead error', async () => {
    mockGetNotifications.mockResolvedValue({
      notifications: [{ id: 'n1', title: 'Test', read: false }],
      unread: 1,
    })
    mockMarkAllAsRead.mockRejectedValue(new Error('API error'))
    const { result } = renderHook(() => useNotifications())
    await waitFor(() => {
      expect(result.current.notifications).toHaveLength(1)
    })
    await act(async () => {
      await result.current.markAllAsRead()
    })
    expect(mockMarkAllAsRead).toHaveBeenCalled()
    expect(mockGetNotifications).toHaveBeenCalledTimes(2)
  })
})
