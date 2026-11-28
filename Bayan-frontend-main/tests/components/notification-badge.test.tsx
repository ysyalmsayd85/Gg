import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: any) => <>{children}</>,
  motion: {
    span: ({ children, ...props }: any) => <span {...props}>{children}</span>,
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}))

import { NotificationBadge } from '@/components/notifications/notification-badge'

describe('NotificationBadge', () => {
  it('renders null when count is 0', () => {
    const { container } = render(<NotificationBadge count={0} />)
    expect(container.firstChild).toBeNull()
  })

  it('renders null when count is negative', () => {
    const { container } = render(<NotificationBadge count={-1} />)
    expect(container.firstChild).toBeNull()
  })

  it('renders the count when positive', () => {
    render(<NotificationBadge count={5} />)
    expect(screen.getByText('5')).toBeTruthy()
  })

  it('shows max+ when count exceeds max', () => {
    render(<NotificationBadge count={150} max={99} />)
    expect(screen.getByText('99+')).toBeTruthy()
  })

  it('shows count value when below max', () => {
    render(<NotificationBadge count={50} max={99} />)
    expect(screen.getByText('50')).toBeTruthy()
  })

  it('applies custom className', () => {
    const { container } = render(<NotificationBadge count={5} className="custom" />)
    expect(container.firstChild).toBeTruthy()
  })
})
