import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RatingDisplay } from '@/components/explore/rating-display'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string, params?: Record<string, string | number>) => {
      if (key === 'explore.rating_label' && params) {
        return `تقييم ${params.rating} من ${params.max}`
      }
      return ({
        'library.sort_rating': 'تقييم',
      })[key] || key
    },
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

describe('RatingDisplay', () => {
  it('renders rating value', () => {
    render(<RatingDisplay rating={4.5} />)
    expect(screen.getByText('4.5')).toBeInTheDocument()
  })

  it('renders review count', () => {
    render(<RatingDisplay rating={3} reviewsCount={120} />)
    expect(screen.getByText(/١٢٠\s*تقييم/)).toBeInTheDocument()
  })

  it('has accessible label', () => {
    render(<RatingDisplay rating={4.2} />)
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'تقييم 4.2 من 5')
  })

  it('renders 5 stars by default', () => {
    const { container } = render(<RatingDisplay rating={5} showValue={false} />)
    const stars = container.querySelectorAll('svg.lucide-star')
    expect(stars.length).toBe(5)
  })

  it('does not show value when showValue is false', () => {
    render(<RatingDisplay rating={3} showValue={false} />)
    expect(screen.queryByText('3.0')).not.toBeInTheDocument()
  })

  it('does not render review count when not provided', () => {
    render(<RatingDisplay rating={4} />)
    expect(screen.queryByText(/تقييم/)).not.toBeInTheDocument()
  })
})
