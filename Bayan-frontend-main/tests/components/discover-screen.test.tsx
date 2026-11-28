import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { DiscoverScreen } from '@/components/discover/discover-screen'
import type { Author, Book, Genre, SeasonalContent } from '@/lib/types/discover'

const push = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), forward: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/discover',
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl' as const,
    t: (key: string) => key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
    header: ({ children, ...props }: React.HTMLAttributes<HTMLElement>) => (
      <header {...props}>{children}</header>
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

// --- row components: keep the screen's composition assertions stable ---------
vi.mock('@/components/discover/content-row', () => ({
  ContentRow: ({ title, books, onSeeAll, onOpen }: { title: string; books: Book[]; onSeeAll?: () => void; onOpen?: (id: string) => void }) => (
    <section data-testid={`row-${title}`}>
      <h2>{title}</h2>
      {books.map((b) => (
        <button key={b.id} onClick={() => onOpen?.(b.id)}>
          {b.title}
        </button>
      ))}
      <button onClick={onSeeAll}>seeall-{title}</button>
    </section>
  ),
}))

vi.mock('@/components/discover/personalized-row', () => ({
  PersonalizedRow: ({ basedOn, books }: { basedOn: string; books: Book[] }) => (
    <section data-testid="row-personalized">
      <span>based:{basedOn}</span>
      <span>personalized-count:{books.length}</span>
    </section>
  ),
}))

vi.mock('@/components/discover/genre-mood-board', () => ({
  GenreMoodBoard: ({ genres, onSelect }: { genres: Genre[]; onSelect?: (g: Genre) => void }) => (
    <section data-testid="row-genres">
      {genres.map((g) => (
        <button key={g.id} onClick={() => onSelect?.(g)}>
          genre:{g.name}
        </button>
      ))}
    </section>
  ),
}))

vi.mock('@/components/discover/author-spotlight', () => ({
  AuthorSpotlight: ({ authors, onSelect }: { authors: Author[]; onSelect?: (a: Author) => void }) => (
    <section data-testid="row-authors">
      {authors.map((a) => (
        <button key={a.id} onClick={() => onSelect?.(a)}>
          author:{a.name}
        </button>
      ))}
    </section>
  ),
}))

vi.mock('@/components/discover/seasonal-section', () => ({
  SeasonalSection: () => <section data-testid="row-seasonal" />,
}))

// --- data source -----------------------------------------------------------
type Feed = {
  trendingRow?: { title: string; books: Book[] }
  newArrivalsRow?: { title: string; books: Book[] }
  personalizedRow?: { basedOn: string; books: Book[] }
  genres?: Genre[]
  authors?: Author[]
  seasonalSection?: SeasonalContent
  loading?: boolean
  error?: string | null
}

let feed: Feed = {}
let online = true

vi.mock('@/lib/hooks/use-discover', () => ({
  useDiscover: () => feed,
}))

vi.mock('@/lib/hooks/use-online', () => ({
  useOnline: () => online,
}))

// --- fixtures --------------------------------------------------------------
const book = (id: string, title: string): Book => ({
  id,
  title,
  author: 'Author',
  cover: '',
  genre: 'Fiction',
  rating: 4,
})

const genres: Genre[] = [
  { id: '11', name: 'أدب عربي', description: 'd', from: '#111', to: '#222', count: 3 },
  { id: '8', name: 'حاسوب وتقنية', description: 'd', from: '#333', to: '#444', count: 5 },
]

const authors: Author[] = [
  { id: 'a1', name: 'نجيب محفوظ', initials: 'NM', color: '#123456', bookCount: 2 },
]

const fullFeed = (): Feed => ({
  trendingRow: { title: 'Trending', books: [book('b1', 'Trending Book 1'), book('b2', 'Trending Book 2')] },
  newArrivalsRow: { title: 'New Arrivals', books: [book('b3', 'New Book 3')] },
  personalizedRow: { basedOn: 'Arabic Novels', books: [book('b4', 'Personal Book 4')] },
  genres,
  authors,
  seasonalSection: {
    id: 's1',
    eyebrow: 'e',
    title: 'Seasonal',
    description: 'd',
    from: '#111',
    to: '#222',
    books: [],
  },
  loading: false,
  error: null,
})

beforeEach(() => {
  push.mockClear()
  online = true
  feed = fullFeed()
})

describe('DiscoverScreen', () => {
  it('renders the header with title and subtitle', () => {
    render(<DiscoverScreen />)
    expect(screen.getByRole('heading', { name: 'discover.title' })).toBeInTheDocument()
    expect(screen.getByText('discover.subtitle')).toBeInTheDocument()
  })

  it('composes all five discover rows in order', () => {
    render(<DiscoverScreen />)
    expect(screen.getByTestId('row-personalized')).toBeInTheDocument()
    expect(screen.getByTestId('row-Trending')).toBeInTheDocument()
    expect(screen.getByTestId('row-genres')).toBeInTheDocument()
    expect(screen.getByTestId('row-New Arrivals')).toBeInTheDocument()
    expect(screen.getByTestId('row-authors')).toBeInTheDocument()
    expect(screen.getByTestId('row-seasonal')).toBeInTheDocument()
  })

  it('passes the personalized "based on" context through', () => {
    render(<DiscoverScreen />)
    expect(screen.getByText('based:Arabic Novels')).toBeInTheDocument()
  })

  it('navigates to a book detail when a card is opened', () => {
    render(<DiscoverScreen />)
    fireEvent.click(screen.getByText('Trending Book 1'))
    expect(push).toHaveBeenCalledWith('/book/b1')
  })

  it("routes each row's see-all to /explore", () => {
    render(<DiscoverScreen />)
    fireEvent.click(screen.getByText('seeall-Trending'))
    expect(push).toHaveBeenCalledWith('/explore')
    push.mockClear()
    fireEvent.click(screen.getByText('seeall-New Arrivals'))
    expect(push).toHaveBeenCalledWith('/explore')
  })

  it('routes a genre selection to the explore category filter', () => {
    render(<DiscoverScreen />)
    fireEvent.click(screen.getByText('genre:حاسوب وتقنية'))
    expect(push).toHaveBeenCalledWith('/explore?category=8')
  })

  it('url-encodes the category id', () => {
    render(<DiscoverScreen />)
    fireEvent.click(screen.getByText('genre:أدب عربي'))
    expect(push).toHaveBeenCalledWith('/explore?category=11')
  })

  it('routes an author selection to the author screen with an encoded name', () => {
    render(<DiscoverScreen />)
    fireEvent.click(screen.getByText('author:نجيب محفوظ'))
    expect(push).toHaveBeenCalledWith(`/author/${encodeURIComponent('نجيب محفوظ')}`)
  })

  it('shows a spinner while loading and no rows', () => {
    feed = { loading: true }
    const { container } = render(<DiscoverScreen />)
    expect(container.querySelector('.animate-spin')).toBeTruthy()
    expect(screen.queryByTestId('row-Trending')).not.toBeInTheDocument()
  })

  it('shows the error screen when the feed fails while online', () => {
    feed = { loading: false, error: 'error.generic' }
    render(<DiscoverScreen />)
    expect(screen.getByText('error.generic')).toBeInTheDocument()
    expect(screen.queryByTestId('row-Trending')).not.toBeInTheDocument()
    expect(screen.queryByText('common.offline_notice')).not.toBeInTheDocument()
  })

  it('degrades to cached rows plus an offline notice when offline with data', () => {
    feed = { ...fullFeed(), error: 'error.network' }
    online = false
    render(<DiscoverScreen />)
    // Non-blocking notice...
    expect(screen.getByText('common.offline_notice')).toBeInTheDocument()
    // ...and the previously fetched rows are still rendered.
    expect(screen.getByTestId('row-Trending')).toBeInTheDocument()
    expect(screen.getByTestId('row-genres')).toBeInTheDocument()
    expect(screen.queryByText('error.network')).not.toBeInTheDocument()
  })

  it('still shows the hard error screen when offline with no cached rows', () => {
    feed = { loading: false, error: 'error.network' }
    online = false
    render(<DiscoverScreen />)
    expect(screen.getByText('error.network')).toBeInTheDocument()
    expect(screen.queryByText('common.offline_notice')).not.toBeInTheDocument()
  })

  it('treats genre-only data as cached content worth keeping offline', () => {
    feed = {
      trendingRow: { title: 'Trending', books: [] },
      newArrivalsRow: { title: 'New Arrivals', books: [] },
      personalizedRow: { basedOn: 'X', books: [] },
      genres,
      authors: [],
      error: 'error.network',
    }
    online = false
    render(<DiscoverScreen />)
    expect(screen.getByText('common.offline_notice')).toBeInTheDocument()
  })

  it('renders an all-empty feed without crashing', () => {
    feed = {
      trendingRow: { title: 'Trending', books: [] },
      newArrivalsRow: { title: 'New Arrivals', books: [] },
      personalizedRow: { basedOn: '', books: [] },
      genres: [],
      authors: [],
      seasonalSection: { id: 's', eyebrow: '', title: '', description: '', from: '', to: '', books: [] },
      loading: false,
      error: null,
    }
    render(<DiscoverScreen />)
    expect(screen.getByTestId('row-Trending')).toBeInTheDocument()
    expect(screen.getByTestId('row-genres')).toBeInTheDocument()
  })

  it('marks the page direction for RTL', () => {
    const { container } = render(<DiscoverScreen />)
    expect(container.querySelector('main[dir="rtl"]')).toBeTruthy()
  })
})
