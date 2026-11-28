import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    main: ({ children, ...props }: any) => <main {...props}>{children}</main>,
    nav: ({ children, ...props }: any) => <nav {...props}>{children}</nav>,
    h1: ({ children, ...props }: any) => <h1 {...props}>{children}</h1>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
  useReducedMotion: () => false,
  useScroll: () => ({ scrollYProgress: { on: () => {} } }),
  useTransform: () => ({}),
  useSpring: (v: any) => v,
}))

const mockSearch = vi.fn()
vi.mock('@/lib/api/books', () => ({
  booksApi: {
    search: (...args: any[]) => mockSearch(...args),
  },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}))

vi.mock('@/components/explore/book-card', () => ({
  BookCard: (props: any) => <div data-testid="book-card">{props.book.title}</div>,
}))

import { CategoryResults } from '@/components/explore/category-results'

describe('CategoryResults', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows loading state initially', () => {
    mockSearch.mockReturnValue(new Promise(() => {}))
    const { container } = render(<CategoryResults categoryId="1" categoryName="Fiction" />)
    expect(container.querySelector('.animate-spin')).toBeTruthy()
  })

  it('renders books after loading', async () => {
    mockSearch.mockResolvedValue({
      data: {
        results: [
          { id: 1, title: 'Book 1', author: 'Author 1', description: '', tags: [], pub_year: 2024, category_id: 1, file_url: '', file_size_mb: 0, views: 0, downloads: 0, category_name: 'Fiction', cover_url: '/cover1.jpg', rating: 4 },
        ],
        total: 1, page: 1, page_size: 50, has_next: false, from_scraper: false,
      },
    })
    render(<CategoryResults categoryId="1" categoryName="Fiction" />)
    await waitFor(() => {
      expect(screen.getByText('Book 1')).toBeTruthy()
    })
    const fictionElements = screen.getAllByText('Fiction')
    expect(fictionElements.length).toBeGreaterThanOrEqual(1)
  })

  it('shows error state on failure', async () => {
    mockSearch.mockRejectedValue(new Error('Network error'))
    render(<CategoryResults categoryId="1" categoryName="Fiction" />)
    await waitFor(() => {
      expect(screen.getByText('explore.failed_load_books')).toBeTruthy()
    })
  })

  it('shows back button and category name', async () => {
    mockSearch.mockResolvedValue({
      data: {
        results: [
          { id: 1, title: 'Test Book', author: 'Author', description: '', tags: [], pub_year: 2024, category_id: 1, file_url: '', file_size_mb: 0, views: 0, downloads: 0, category_name: 'Fiction', cover_url: '', rating: 0 },
        ],
        total: 1, page: 1, page_size: 50, has_next: false, from_scraper: false,
      },
    })
    render(<CategoryResults categoryId="1" categoryName="Fiction" />)
    await waitFor(() => {
      const fictionElements = screen.getAllByText('Fiction')
      expect(fictionElements.length).toBeGreaterThanOrEqual(1)
    })
    expect(screen.getByText('explore.browse')).toBeTruthy()
  })
})
