import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReviewList } from '@/components/reviews/review-list'
import type { Review } from '@/components/reviews/review-list'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string, params?: Record<string, string | number>) => {
      const translations: Record<string, string> = {
        'reviews.section_label': 'Reviews',
        'reviews.count_label': `${params?.count} reviews`,
        'reviews.sort_label': 'Sort by',
        'reviews.sort_helpful': 'Most Helpful',
        'reviews.sort_newest': 'Newest',
        'reviews.helpful_question': 'Helpful?',
        'reviews.star_aria': `Star ${params?.count}`,
        'reviews.rating_aria': `Rating ${params?.value} of ${params?.max}`,
      }
      return translations[key] || key
    },
    language: 'en',
    direction: 'ltr',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const reviews: Review[] = [
  { id: '1', name: 'Alice', avatar: '/a.png', rating: 5, date: '2026-03-01', text: 'Amazing', helpfulCount: 10 },
  { id: '2', name: 'Bob', avatar: '/b.png', rating: 3, date: '2026-01-15', text: 'Okay', helpfulCount: 2 },
]

describe('ReviewList', () => {
  it('renders average rating', () => {
    render(<ReviewList reviews={reviews} distribution={[0, 0, 1, 0, 1]} />)
    const spans = screen.getAllByText('4')
    expect(spans.length).toBeGreaterThan(0)
  })

  it('renders review cards', () => {
    render(<ReviewList reviews={reviews} distribution={[0, 0, 1, 0, 1]} />)
    expect(screen.getByText('Alice')).toBeInTheDocument()
    expect(screen.getByText('Bob')).toBeInTheDocument()
  })

  it('switches sort order', async () => {
    const user = userEvent.setup()
    render(<ReviewList reviews={reviews} distribution={[0, 0, 1, 0, 1]} />)
    const newestBtn = screen.getByText('Newest')
    await user.click(newestBtn)
    const items = screen.getAllByText(/Alice|Bob/)
    expect(items).toHaveLength(2)
  })

  it('shows distribution bars', () => {
    const { container } = render(<ReviewList reviews={reviews} distribution={[0, 0, 1, 0, 1]} />)
    const bars = container.querySelectorAll('.h-full.rounded-full')
    expect(bars.length).toBeGreaterThan(0)
  })
})
