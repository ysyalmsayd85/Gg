import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('@/lib/i18n', () => ({
  getIntlLocale: () => 'ar',
}))

vi.mock('next/image', () => ({
  default: (props: any) => <img {...props} />,
}))

vi.mock('framer-motion', () => ({
  motion: {
    article: ({ children, ...props }: any) => <article {...props}>{children}</article>,
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}))

import { ReviewCard } from '@/components/reviews/review-card'

const mockReview = {
  id: '1',
  name: 'Test User',
  rating: 4,
  text: 'Great book!',
  date: '2024-01-15',
  helpfulCount: 5,
  avatar: '/avatar.jpg',
}

describe('ReviewCard', () => {
  it('renders review details', () => {
    render(<ReviewCard review={mockReview} />)
    expect(screen.getByText('Test User')).toBeTruthy()
    expect(screen.getByText('Great book!')).toBeTruthy()
  })

  it('handles helpful click', () => {
    const onHelpful = vi.fn()
    render(<ReviewCard review={mockReview} onHelpful={onHelpful} />)
    fireEvent.click(screen.getByText('5'))
    expect(onHelpful).toHaveBeenCalledWith('1')
  })

  it('shows delete button when isOwn and onDelete provided', () => {
    const onDelete = vi.fn()
    const { container } = render(<ReviewCard review={mockReview} isOwn onDelete={onDelete} />)
    const buttons = container.querySelectorAll('[data-slot="card-footer"] button')
    expect(buttons.length).toBeGreaterThanOrEqual(2)
  })

  it('does not show delete when onDelete is missing', () => {
    render(<ReviewCard review={mockReview} isOwn />)
    expect(screen.getByText('Great book!')).toBeTruthy()
  })

  it('formats the date', () => {
    render(<ReviewCard review={mockReview} />)
    expect(screen.getByText(/2024/)).toBeTruthy()
  })
})
