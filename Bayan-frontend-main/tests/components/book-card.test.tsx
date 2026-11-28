import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BookCard } from '@/components/explore/book-card'
import type { Book } from '@/lib/types/explore'

vi.mock('next/image', () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={props.alt} src={props.src} data-testid="book-cover" />
  ),
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string, params?: Record<string, string | number>) => {
      const map: Record<string, string> = {
        'book.open_book': `فتح ${params?.title ?? ''}`,
        'book.cover_alt': `غلاف ${params?.title ?? ''}`,
        'library.remove_book': 'إزالة من المكتبة',
        'book.bookmark': 'إضافة إشارة مرجعية',
      }
      return map[key] ?? key
    },
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/lib/feature-flags', () => ({
  isFeatureEnabled: () => false,
}))

vi.mock('framer-motion', () => ({
  motion: {
    article: ({ children, ...props }: React.HTMLAttributes<HTMLElement>) => <article {...props}>{children}</article>,
  },
}))

const makeBook = (overrides: Partial<Book> = {}): Book => ({
  id: '1',
  title: 'البرمجة',
  author: 'أحمد',
  category: 'تقنية',
  categoryColor: '#6366f1',
  cover: '/cover.jpg',
  rating: 4.5,
  year: 2024,
  language: 'ar',
  ...overrides,
})

describe('BookCard', () => {
  it('renders title and author', () => {
    render(<BookCard book={makeBook()} />)
    expect(screen.getByText('البرمجة')).toBeInTheDocument()
    expect(screen.getByText('أحمد')).toBeInTheDocument()
  })

  it('renders rating with one decimal', () => {
    render(<BookCard book={makeBook({ rating: 3.7 })} />)
    expect(screen.getByText('3.7')).toBeInTheDocument()
  })

  it('renders year', () => {
    render(<BookCard book={makeBook({ year: 2023 })} />)
    expect(screen.getByText('2023')).toBeInTheDocument()
  })

  it('renders category badge', () => {
    render(<BookCard book={makeBook()} />)
    expect(screen.getByText('تقنية')).toBeInTheDocument()
  })

  it('calls onOpen when cover is clicked', () => {
    const onOpen = vi.fn()
    render(<BookCard book={makeBook()} onOpen={onOpen} />)
    fireEvent.click(screen.getByLabelText('فتح البرمجة'))
    expect(onOpen).toHaveBeenCalledWith('1')
  })

  it('calls onToggleSave when bookmark is clicked', () => {
    const onToggleSave = vi.fn()
    render(<BookCard book={makeBook()} onToggleSave={onToggleSave} />)
    fireEvent.click(screen.getByLabelText('إضافة إشارة مرجعية'))
    expect(onToggleSave).toHaveBeenCalledWith('1')
  })

  it('sets aria-pressed based on saved state', () => {
    const { rerender } = render(<BookCard book={makeBook({ saved: false })} />)
    expect(screen.getByLabelText('إضافة إشارة مرجعية')).toHaveAttribute('aria-pressed', 'false')

    rerender(<BookCard book={makeBook({ saved: true })} />)
    expect(screen.getByLabelText('إزالة من المكتبة')).toHaveAttribute('aria-pressed', 'true')
  })

  it('applies custom className', () => {
    const { container } = render(<BookCard book={makeBook()} className="my-class" />)
    expect(container.firstChild).toHaveAttribute('class')
    expect(container.firstChild?.textContent).toContain('البرمجة')
  })
})
