import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ContentRow } from '@/components/discover/content-row'
import { PersonalizedRow } from '@/components/discover/personalized-row'
import { GenreMoodBoard } from '@/components/discover/genre-mood-board'
import { AuthorSpotlight } from '@/components/discover/author-spotlight'
import { SeasonalSection } from '@/components/discover/seasonal-section'
import { Reveal } from '@/components/discover/reveal'
import { HorizontalScroller } from '@/components/discover/horizontal-scroller'
import type { Author, Book, Genre, SeasonalContent } from '@/lib/types/discover'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string) => key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

// framer-motion is stubbed to plain elements: these suites assert the components'
// own conditional rendering and callback wiring, not the animation timeline.
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
    section: ({ children, ...props }: React.HTMLAttributes<HTMLElement>) => (
      <section {...props}>{children}</section>
    ),
    span: ({ children, ...props }: React.HTMLAttributes<HTMLSpanElement>) => (
      <span {...props}>{children}</span>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useReducedMotion: () => false,
}))

vi.mock('@/components/discover/book-card', () => ({
  BookCard: ({
    book,
    size,
    onOpen,
  }: {
    book: Book
    size?: string
    onOpen?: (id: string) => void
  }) => (
    <div data-testid={`card-${book.id}`} data-size={size}>
      <span>{book.title}</span>
      <button onClick={() => onOpen?.(book.id)}>open-{book.id}</button>
    </div>
  ),
}))

const book = (id: string, overrides: Partial<Book> = {}): Book => ({
  id,
  title: `Book ${id}`,
  author: 'Author',
  cover: '',
  genre: 'Fiction',
  rating: 4,
  ...overrides,
})

const books: Book[] = [book('b1'), book('b2'), book('b3'), book('b4')]

// ---------------------------------------------------------------------------

describe('Reveal', () => {
  it('renders children inside a forwarded-ref section', () => {
    const { container } = render(<Reveal className="w-full">inner</Reveal>)
    const section = container.querySelector('section')
    expect(section).toBeTruthy()
    expect(section).toHaveClass('w-full')
    expect(screen.getByText('inner')).toBeInTheDocument()
  })

  it('forwards its ref to the section element', () => {
    const ref = { current: null as HTMLDivElement | null }
    render(<Reveal ref={ref}>x</Reveal>)
    expect(ref.current).toBeInstanceOf(HTMLElement)
    expect(ref.current?.tagName).toBe('SECTION')
  })
})

describe('HorizontalScroller', () => {
  it('renders a horizontal track wrapping each child', () => {
    const { container } = render(
      <HorizontalScroller className="extra">
        <span>one</span>
        <span>two</span>
      </HorizontalScroller>,
    )
    const track = container.firstElementChild as HTMLElement
    expect(track).toHaveClass('overflow-x-auto')
    expect(track).toHaveClass('extra')
    expect(screen.getByText('one')).toBeInTheDocument()
    expect(screen.getByText('two')).toBeInTheDocument()
  })

  it('renders a track for zero children without crashing', () => {
    const { container } = render(<HorizontalScroller>{[]}</HorizontalScroller>)
    expect(container.firstElementChild).toBeTruthy()
  })
})

// ---------------------------------------------------------------------------

describe('ContentRow (row layout)', () => {
  it('renders the title and a card per book', () => {
    render(<ContentRow title="Trending" books={books} />)
    expect(screen.getByRole('heading', { name: 'Trending' })).toBeInTheDocument()
    for (const b of books) expect(screen.getByTestId(`card-${b.id}`)).toBeInTheDocument()
  })

  it('invokes onSeeAll from the see-all control', () => {
    const onSeeAll = vi.fn()
    render(<ContentRow title="Trending" books={books} onSeeAll={onSeeAll} />)
    fireEvent.click(screen.getByText('common.see_all'))
    expect(onSeeAll).toHaveBeenCalledTimes(1)
  })

  it('wires onOpen through to each card', () => {
    const onOpen = vi.fn()
    render(<ContentRow title="Trending" books={books} onOpen={onOpen} />)
    fireEvent.click(screen.getByText('open-b2'))
    expect(onOpen).toHaveBeenCalledWith('b2')
  })

  it('renders an empty scroller when there are no books', () => {
    render(<ContentRow title="Trending" books={[]} />)
    expect(screen.getByRole('heading', { name: 'Trending' })).toBeInTheDocument()
    expect(screen.queryByTestId('card-b1')).not.toBeInTheDocument()
  })
})

describe('ContentRow (bento layout)', () => {
  it('promotes the first book to the large feature slot', () => {
    render(<ContentRow title="Trending" books={books} layout="bento" />)
    // The feature book is rendered twice: the sm+ span slot and the sm:hidden slot.
    const b1 = screen.getAllByTestId('card-b1')
    expect(b1).toHaveLength(2)
    expect(b1.some((el) => el.getAttribute('data-size') === 'lg')).toBe(true)
    expect(b1.some((el) => el.getAttribute('data-size') === 'md')).toBe(true)
  })

  it('renders the remaining books as medium cards', () => {
    render(<ContentRow title="Trending" books={books} layout="bento" />)
    expect(screen.getByTestId('card-b2')).toHaveAttribute('data-size', 'md')
    expect(screen.getByTestId('card-b3')).toHaveAttribute('data-size', 'md')
  })

  it('caps the secondary cards at six', () => {
    const many = Array.from({ length: 12 }, (_, i) => book(`m${i}`))
    render(<ContentRow title="Trending" books={many} layout="bento" />)
    // 12 books → the first is the feature (rendered in the sm+ slot and the
    // sm:hidden slot = 2 instances) plus rest.slice(0, 6) = m1..m6.
    expect(screen.getAllByTestId(/^card-m/)).toHaveLength(8)
    expect(screen.getByTestId('card-m6')).toBeInTheDocument()
    expect(screen.queryByTestId('card-m7')).not.toBeInTheDocument()
  })

  it('falls back to the plain row layout when bento has no books', () => {
    render(<ContentRow title="Trending" books={[]} layout="bento" />)
    expect(screen.getByRole('heading', { name: 'Trending' })).toBeInTheDocument()
    expect(screen.queryAllByTestId(/^card-/)).toHaveLength(0)
  })

  it('still wires onSeeAll and onOpen in bento layout', () => {
    const onSeeAll = vi.fn()
    const onOpen = vi.fn()
    render(<ContentRow title="Trending" books={books} layout="bento" onSeeAll={onSeeAll} onOpen={onOpen} />)
    fireEvent.click(screen.getByText('common.see_all'))
    expect(onSeeAll).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getAllByText('open-b2')[0])
    expect(onOpen).toHaveBeenCalledWith('b2')
  })
})

// ---------------------------------------------------------------------------

describe('PersonalizedRow', () => {
  it('renders the recommended badge and the "because you read" context', () => {
    render(<PersonalizedRow basedOn="Arabic Novels" books={books} />)
    expect(screen.getByText('discover.recommended')).toBeInTheDocument()
    expect(screen.getByText('Arabic Novels')).toBeInTheDocument()
    expect(screen.getByText(/discover.because_you_read/)).toBeInTheDocument()
  })

  it('renders one card per book', () => {
    render(<PersonalizedRow basedOn="X" books={books} />)
    for (const b of books) expect(screen.getByTestId(`card-${b.id}`)).toBeInTheDocument()
  })

  it('renders cards at the large size', () => {
    render(<PersonalizedRow basedOn="X" books={books} />)
    expect(screen.getByTestId('card-b1')).toHaveAttribute('data-size', 'lg')
  })

  it('applies a genre gradient derived from the first book', () => {
    const { container } = render(
      <PersonalizedRow basedOn="X" books={[book('g1', { genre: 'رواية' })]} />,
    )
    const panel = container.querySelector('.rounded-3xl') as HTMLElement
    expect(panel.getAttribute('style')).toContain('linear-gradient')
  })

  it('omits the gradient when no book carries a genre', () => {
    const { container } = render(
      <PersonalizedRow basedOn="X" books={[book('g2', { genre: '' })]} />,
    )
    const panel = container.querySelector('.rounded-3xl') as HTMLElement
    expect(panel.getAttribute('style')).toBeNull()
  })

  it('renders the row with no books at all', () => {
    render(<PersonalizedRow basedOn="Nothing yet" books={[]} />)
    expect(screen.getByText('Nothing yet')).toBeInTheDocument()
    expect(screen.queryAllByTestId(/^card-/)).toHaveLength(0)
  })

  it('wires onSeeAll and onOpen', () => {
    const onSeeAll = vi.fn()
    const onOpen = vi.fn()
    render(<PersonalizedRow basedOn="X" books={books} onSeeAll={onSeeAll} onOpen={onOpen} />)
    fireEvent.click(screen.getByText('common.see_all'))
    fireEvent.click(screen.getByText('open-b1'))
    expect(onSeeAll).toHaveBeenCalledTimes(1)
    expect(onOpen).toHaveBeenCalledWith('b1')
  })
})

// ---------------------------------------------------------------------------

describe('GenreMoodBoard', () => {
  const genres: Genre[] = [
    { id: 'g1', name: 'Fiction', description: 'Novels and stories', from: '#111', to: '#222', count: 12 },
    { id: 'g2', name: 'Science', description: 'Natural sciences', from: '#333', to: '#444', count: 7 },
  ]

  it('falls back to the default categories heading', () => {
    render(<GenreMoodBoard genres={genres} />)
    expect(screen.getByRole('heading', { name: 'discover.categories' })).toBeInTheDocument()
  })

  it('uses a custom title when provided', () => {
    render(<GenreMoodBoard genres={genres} title="Mood" />)
    expect(screen.getByRole('heading', { name: 'Mood' })).toBeInTheDocument()
  })

  it('renders each genre name, description and book count', () => {
    render(<GenreMoodBoard genres={genres} />)
    expect(screen.getByText('Fiction')).toBeInTheDocument()
    expect(screen.getByText('Novels and stories')).toBeInTheDocument()
    expect(screen.getByText('12 explore.type_book')).toBeInTheDocument()
    expect(screen.getByText('7 explore.type_book')).toBeInTheDocument()
  })

  it('reports the selected genre back to the caller', () => {
    const onSelect = vi.fn()
    render(<GenreMoodBoard genres={genres} onSelect={onSelect} />)
    fireEvent.click(screen.getByText('Science'))
    expect(onSelect).toHaveBeenCalledWith(genres[1])
  })

  it('does not crash when a genre tile is clicked without onSelect', () => {
    render(<GenreMoodBoard genres={genres} />)
    expect(() => fireEvent.click(screen.getByText('Fiction'))).not.toThrow()
  })

  it('renders no tiles for an empty genre list but keeps the heading', () => {
    render(<GenreMoodBoard genres={[]} />)
    expect(screen.getByRole('heading', { name: 'discover.categories' })).toBeInTheDocument()
    expect(screen.queryByText('Fiction')).not.toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------

describe('AuthorSpotlight', () => {
  const authors: Author[] = [
    { id: 'a1', name: 'Naguib Mahfouz', initials: 'NM', color: '#123456', bookCount: 12, era: '1950s' },
    { id: 'a2', name: 'Jane Austen', initials: 'JA', color: '#654321', bookCount: 4 },
  ]

  it('falls back to the default spotlight heading', () => {
    render(<AuthorSpotlight authors={authors} />)
    expect(screen.getByRole('heading', { name: 'discover.author_spotlight' })).toBeInTheDocument()
  })

  it('uses a custom title when provided', () => {
    render(<AuthorSpotlight authors={authors} title="Writers" />)
    expect(screen.getByRole('heading', { name: 'Writers' })).toBeInTheDocument()
  })

  it('renders author name, initials and book count', () => {
    render(<AuthorSpotlight authors={authors} />)
    expect(screen.getByText('Naguib Mahfouz')).toBeInTheDocument()
    expect(screen.getByText('NM')).toBeInTheDocument()
    expect(screen.getByText('12 explore.type_book')).toBeInTheDocument()
    expect(screen.getByText('4 explore.type_book')).toBeInTheDocument()
  })

  it('renders the era only when present', () => {
    render(<AuthorSpotlight authors={authors} />)
    expect(screen.getByText('1950s')).toBeInTheDocument()
    expect(screen.queryByText('era')).not.toBeInTheDocument()
  })

  it('hides the decorative avatar from assistive tech', () => {
    const { container } = render(<AuthorSpotlight authors={authors} />)
    const avatar = container.querySelector('[aria-hidden]')
    expect(avatar).toBeTruthy()
  })

  it('reports the selected author back to the caller', () => {
    const onSelect = vi.fn()
    render(<AuthorSpotlight authors={authors} onSelect={onSelect} />)
    fireEvent.click(screen.getByText('Jane Austen'))
    expect(onSelect).toHaveBeenCalledWith(authors[1])
  })

  it('does not crash when an author is clicked without onSelect', () => {
    render(<AuthorSpotlight authors={authors} />)
    expect(() => fireEvent.click(screen.getByText('Naguib Mahfouz'))).not.toThrow()
  })

  it('renders no tiles for an empty author list but keeps the heading', () => {
    render(<AuthorSpotlight authors={[]} />)
    expect(screen.getByRole('heading', { name: 'discover.author_spotlight' })).toBeInTheDocument()
    expect(screen.queryByText('Naguib Mahfouz')).not.toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------

describe('SeasonalSection', () => {
  const content: SeasonalContent = {
    id: 's1',
    eyebrow: 'This month',
    title: 'Ramadan picks',
    description: 'A curated seasonal shelf.',
    from: '#7c2d12',
    to: '#f59e0b',
    books,
  }

  it('renders the eyebrow, title, description and books', () => {
    render(<SeasonalSection content={content} />)
    expect(screen.getByText('This month')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ramadan picks' })).toBeInTheDocument()
    expect(screen.getByText('A curated seasonal shelf.')).toBeInTheDocument()
    for (const b of books) expect(screen.getByTestId(`card-${b.id}`)).toBeInTheDocument()
  })

  it('renders a gradient background from the supplied colors', () => {
    const { container } = render(<SeasonalSection content={content} />)
    const section = container.querySelector('section') as HTMLElement
    // jsdom normalises hex stops to rgb().
    expect(section.getAttribute('style')).toContain('linear-gradient(150deg')
    expect(section.getAttribute('style')).toContain('rgb(124, 45, 18)')
    expect(section.getAttribute('style')).toContain('rgb(245, 158, 11)')
  })

  it('renders nothing when the API returned no gradient colors (empty fallback)', () => {
    const { container } = render(
      <SeasonalSection content={{ ...content, from: '', to: '' }} />,
    )
    // Guards the a11y defect where white copy landed on the light page background.
    expect(container.querySelector('section')).toBeNull()
  })

  it('renders nothing when only one gradient stop is missing', () => {
    const { container } = render(<SeasonalSection content={{ ...content, from: '', to: '#fff' }} />)
    expect(container.querySelector('section')).toBeNull()
  })

  it('renders a section with no books', () => {
    const { container } = render(<SeasonalSection content={{ ...content, books: [] }} />)
    expect(container.querySelector('section')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Ramadan picks' })).toBeInTheDocument()
  })

  it('wires onOpen to the book cards', () => {
    const onOpen = vi.fn()
    render(<SeasonalSection content={content} onOpen={onOpen} />)
    fireEvent.click(screen.getByText('open-b1'))
    expect(onOpen).toHaveBeenCalledWith('b1')
  })
})
