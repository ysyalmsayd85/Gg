import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { TrendingCarousel } from '@/components/explore/trending-carousel'
import type { Book } from '@/lib/types/explore'

let languageState = { language: 'ar', direction: 'rtl' as 'rtl' | 'ltr' }

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    ...languageState,
    t: (key: string) => key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/lib/motion', () => ({
  spring: { type: 'spring' as const },
}))

// BookCard is exercised on its own; stub it so the carousel's own contract
// (nav buttons, scrollBy, callback wiring) is tested in isolation.
vi.mock('@/components/explore/book-card', () => ({
  BookCard: ({
    book,
    onToggleSave,
    onOpen,
  }: {
    book: Book
    onToggleSave?: (id: string) => void
    onOpen?: (id: string) => void
  }) => (
    <div data-testid={`book-card-${book.id}`}>
      <span>{book.title}</span>
      <button onClick={() => onToggleSave?.(book.id)}>save-{book.id}</button>
      <button onClick={() => onOpen?.(book.id)}>open-{book.id}</button>
    </div>
  ),
}))

const makeBook = (id: string, overrides: Partial<Book> = {}): Book =>
  ({
    id,
    title: `Book ${id}`,
    author: 'Author',
    category: 'Fiction',
    categoryColor: '#123456',
    cover: '',
    rating: 4,
    year: 2000,
    ...overrides,
  }) as Book

const books: Book[] = [makeBook('b1'), makeBook('b2'), makeBook('b3')]

beforeEach(() => {
  languageState = { language: 'ar', direction: 'rtl' }
})

/** JSDOM gives elements clientWidth = 0; force it so scrollBy amounts are testable. */
function stubTrackWidth(width = 1000) {
  const track = document.querySelector('.overflow-x-auto') as HTMLElement
  Object.defineProperty(track, 'clientWidth', { configurable: true, value: width })
  const calls: Array<{ left: number; behavior: string }> = []
  track.scrollBy = (opts: ScrollToOptions) => {
    calls.push({ left: Number(opts.left), behavior: String(opts.behavior) })
  }
  return calls
}

describe('TrendingCarousel', () => {
  it('renders the section title and one card per book', () => {
    render(<TrendingCarousel title="Trending" books={books} />)
    expect(screen.getByText('Trending')).toBeInTheDocument()
    expect(screen.getByTestId('book-card-b1')).toBeInTheDocument()
    expect(screen.getByTestId('book-card-b2')).toBeInTheDocument()
    expect(screen.getByTestId('book-card-b3')).toBeInTheDocument()
  })

  it('renders the track with no cards when there are no books', () => {
    const { container } = render(<TrendingCarousel title="Trending" books={[]} />)
    expect(screen.getByText('Trending')).toBeInTheDocument()
    // The scroll track itself is always present so the nav controls stay wired.
    expect(container.querySelector('.overflow-x-auto')).toBeTruthy()
    expect(container.querySelectorAll('[data-testid^="book-card-"]')).toHaveLength(0)
  })

  it('exposes previous/next controls with accessible names', () => {
    render(<TrendingCarousel title="Trending" books={books} />)
    expect(screen.getByLabelText('common.previous')).toBeInTheDocument()
    expect(screen.getByLabelText('common.next')).toBeInTheDocument()
  })

  it('scrolls forward (negative offset) on Next in RTL', () => {
    render(<TrendingCarousel title="Trending" books={books} />)
    const calls = stubTrackWidth(1000)
    fireEvent.click(screen.getByLabelText('common.next'))
    // RTL: the visual start is on the right, so "next" scrolls left (negative).
    expect(calls).toEqual([{ left: -800, behavior: 'smooth' }])
  })

  it('scrolls backward on Previous in RTL', () => {
    render(<TrendingCarousel title="Trending" books={books} />)
    const calls = stubTrackWidth(1000)
    fireEvent.click(screen.getByLabelText('common.previous'))
    expect(calls).toEqual([{ left: 800, behavior: 'smooth' }])
  })

  it('inverts the scroll direction in LTR', () => {
    languageState = { language: 'en', direction: 'ltr' }
    render(<TrendingCarousel title="Trending" books={books} />)
    const calls = stubTrackWidth(1000)
    fireEvent.click(screen.getByLabelText('common.next'))
    expect(calls).toEqual([{ left: 800, behavior: 'smooth' }])
    fireEvent.click(screen.getByLabelText('common.previous'))
    expect(calls[1]).toEqual({ left: -800, behavior: 'smooth' })
  })

  it('keeps the nav controls usable with an empty book list', () => {
    render(<TrendingCarousel title="Trending" books={[]} />)
    const calls = stubTrackWidth(500)
    fireEvent.click(screen.getByLabelText('common.next'))
    fireEvent.click(screen.getByLabelText('common.previous'))
    expect(calls).toHaveLength(2)
    expect(calls[0].left).not.toBe(0)
  })

  it('wires onToggleSave through to each card', () => {
    const onToggleSave = vi.fn()
    render(<TrendingCarousel title="Trending" books={books} onToggleSave={onToggleSave} />)
    fireEvent.click(screen.getByText('save-b2'))
    expect(onToggleSave).toHaveBeenCalledWith('b2')
  })

  it('wires onOpenBook through to each card', () => {
    const onOpenBook = vi.fn()
    render(<TrendingCarousel title="Trending" books={books} onOpenBook={onOpenBook} />)
    fireEvent.click(screen.getByText('open-b3'))
    expect(onOpenBook).toHaveBeenCalledWith('b3')
  })

  it('renders cards without optional callbacks', () => {
    render(<TrendingCarousel title="Trending" books={books} />)
    expect(() => {
      fireEvent.click(screen.getByText('save-b1'))
      fireEvent.click(screen.getByText('open-b1'))
    }).not.toThrow()
  })
})
