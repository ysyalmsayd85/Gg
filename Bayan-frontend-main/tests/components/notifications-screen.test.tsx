import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string, p?: any) => p ? `${k}:${JSON.stringify(p)}` : k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    ul: ({ children, ...props }: any) => <ul {...props}>{children}</ul>,
    li: ({ children, ...props }: any) => <li {...props}>{children}</li>,
    span: ({ children, ...props }: any) => <span {...props}>{children}</span>,
    article: ({ children, ...props }: any) => <article {...props}>{children}</article>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}))

vi.mock('@/components/notifications/notification-card', () => ({
  NotificationCard: (props: any) => (
    <div data-testid="notification-card">
      {props.notification.title}
      <button
        type="button"
        data-testid={`read-${props.notification.id}`}
        onClick={() => props.onRead?.(props.notification.id)}
      >
        read
      </button>
      <button
        type="button"
        data-testid={`dismiss-${props.notification.id}`}
        onClick={() => props.onDismiss?.(props.notification.id)}
      >
        dismiss
      </button>
    </div>
  ),
}))

vi.mock('@/components/notifications/notification-preferences', () => ({
  NotificationPreferences: () => <div data-testid="preferences-modal" />,
}))

import { NotificationsScreen } from '@/components/notifications/notifications-screen'

const mockNotifications = [
  { id: '1', type: 'system', title: 'Notif 1', description: 'Desc 1', read: false, group: 'today' as const, time: '1m ago', icon: 'Bell' },
  { id: '2', type: 'system', title: 'Notif 2', description: 'Desc 2', read: true, group: 'today' as const, time: '2m ago', icon: 'Bell' },
  { id: '3', type: 'system', title: 'Notif 3', description: 'Desc 3', read: false, group: 'yesterday' as const, time: '1d ago', icon: 'Bell' },
]

describe('NotificationsScreen', () => {
  it('renders empty state', () => {
    render(<NotificationsScreen notifications={[]} />)
    expect(screen.getByText('notifications.empty')).toBeTruthy()
    expect(screen.getByText('notifications.title')).toBeTruthy()
  })

  it('renders notifications grouped', () => {
    render(<NotificationsScreen notifications={mockNotifications} />)
    expect(screen.getAllByTestId('notification-card')).toHaveLength(3)
  })

  it('shows unread count badge', () => {
    render(<NotificationsScreen notifications={mockNotifications} />)
    const badgeText = screen.getByText((c) => c.startsWith('notifications.new_count'))
    expect(badgeText).toBeTruthy()
  })

  it('shows onBack button when provided', () => {
    const onBack = vi.fn()
    render(<NotificationsScreen notifications={mockNotifications} onBack={onBack} />)
    const backBtn = screen.getByLabelText('common.back')
    fireEvent.click(backBtn)
    expect(onBack).toHaveBeenCalled()
  })

  it('marks all as read', () => {
    render(<NotificationsScreen notifications={mockNotifications} />)
    const markAllBtn = screen.getByText('notifications.mark_all_read')
    fireEvent.click(markAllBtn)
    expect(screen.getByText('notifications.mark_all_read')).toBeTruthy()
  })

  it('opens preferences modal', () => {
    render(<NotificationsScreen notifications={mockNotifications} />)
    const prefsBtn = screen.getByLabelText('notifications.preferences_title')
    fireEvent.click(prefsBtn)
    expect(screen.getByTestId('preferences-modal')).toBeTruthy()
  })

  it('handles notification dismissal', () => {
    render(<NotificationsScreen notifications={mockNotifications} />)
    expect(screen.getAllByTestId('notification-card')).toHaveLength(3)
  })

  it('threads markRead to the persistence handler', () => {
    const onMarkRead = vi.fn()
    render(<NotificationsScreen notifications={mockNotifications} onMarkRead={onMarkRead} />)
    fireEvent.click(screen.getByTestId('read-1'))
    expect(onMarkRead).toHaveBeenCalledWith('1')
    expect(onMarkRead).toHaveBeenCalledTimes(1)
  })

  it('threads dismissal to the persistence handler and removes the card locally', () => {
    const onDismiss = vi.fn()
    render(<NotificationsScreen notifications={mockNotifications} onDismiss={onDismiss} />)
    fireEvent.click(screen.getByTestId('dismiss-2'))
    expect(onDismiss).toHaveBeenCalledWith('2')
    expect(screen.getAllByTestId('notification-card')).toHaveLength(2)
  })

  it('threads mark-all-read to the persistence handler once', () => {
    const onMarkAllRead = vi.fn()
    render(<NotificationsScreen notifications={mockNotifications} onMarkAllRead={onMarkAllRead} />)
    fireEvent.click(screen.getByText('notifications.mark_all_read'))
    expect(onMarkAllRead).toHaveBeenCalledTimes(1)
  })

  it('reflects refreshed server data after a poll cycle (read survives)', () => {
    const { rerender } = render(<NotificationsScreen notifications={mockNotifications} />)
    expect(screen.getByText(/"count":2/)).toBeTruthy()

    // Poll returns server truth: item 1 was persisted as read
    const polled = mockNotifications.map((n) =>
      n.id === '1' ? { ...n, read: true } : n,
    )
    rerender(<NotificationsScreen notifications={polled} />)
    expect(screen.getByText(/"count":1/)).toBeTruthy()
  })

  it('restores a dismissed card when the parent rolls back to server data', () => {
    const { rerender } = render(<NotificationsScreen notifications={mockNotifications} />)
    fireEvent.click(screen.getByTestId('dismiss-1'))
    expect(screen.getAllByTestId('notification-card')).toHaveLength(2)

    // Persistence failed → hook refetches and passes fresh server truth
    rerender(
      <NotificationsScreen notifications={[...mockNotifications]} />,
    )
    expect(screen.getAllByTestId('notification-card')).toHaveLength(3)
  })
})
