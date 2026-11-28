import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { NotificationCard } from '@/components/notifications/notification-card'
import type { AppNotification } from '@/lib/types/notifications'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string) => ({
      'notifications.unread': 'غير مقروء',
      'notifications.type_book_found': 'كتاب متوفّر',
      'common.delete': 'حذف',
    })[key] || key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div data-motion="div" {...props}>{children}</div>,
    article: ({ children, ...props }: any) => <article data-motion="article" {...props}>{children}</article>,
  },
  useMotionValue: () => ({ get: () => 0 }),
  useTransform: () => ({ get: () => 0 }),
}))

const baseNotification: AppNotification = {
  id: 'n1',
  type: 'bookFound',
  title: 'Book Available!',
  description: 'Your requested book is now available.',
  time: '2 hours ago',
  read: false,
  group: 'today',
}

describe('NotificationCard', () => {
  it('renders title and description', () => {
    render(<NotificationCard notification={baseNotification} onDismiss={vi.fn()} />)
    expect(screen.getByText('Book Available!')).toBeInTheDocument()
    expect(screen.getByText('Your requested book is now available.')).toBeInTheDocument()
  })

  it('shows unread dot when notification is unread', () => {
    render(<NotificationCard notification={baseNotification} onDismiss={vi.fn()} />)
    expect(screen.getByLabelText('غير مقروء')).toBeInTheDocument()
  })

  it('hides unread dot when notification is read', () => {
    render(<NotificationCard notification={{ ...baseNotification, read: true }} onDismiss={vi.fn()} />)
    expect(screen.queryByLabelText('غير مقروء')).not.toBeInTheDocument()
  })

  it('renders type label', () => {
    render(<NotificationCard notification={baseNotification} onDismiss={vi.fn()} />)
    expect(screen.getByText('كتاب متوفّر')).toBeInTheDocument()
  })

  it('renders time', () => {
    render(<NotificationCard notification={baseNotification} onDismiss={vi.fn()} />)
    expect(screen.getByText('2 hours ago')).toBeInTheDocument()
  })
})
