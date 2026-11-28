import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { LoadingSpinner } from '@/components/bayan/loading-spinner'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => ({ 'common.loading': 'جارٍ التحميل…' })[key] || key,
    language: 'ar',
    direction: 'rtl',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

describe('LoadingSpinner', () => {
  it('renders with default label', () => {
    render(<LoadingSpinner />)
    expect(screen.getByRole('status')).toHaveTextContent('جارٍ التحميل…')
  })

  it('renders with custom label', () => {
    render(<LoadingSpinner label="Please wait" />)
    expect(screen.getByRole('status')).toHaveTextContent('Please wait')
  })

  it('renders with role status', () => {
    render(<LoadingSpinner />)
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('renders different sizes', () => {
    const { container } = render(<LoadingSpinner size="lg" />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveClass('size-9')
  })
})
