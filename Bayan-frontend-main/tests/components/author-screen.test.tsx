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

const mockSearch = vi.fn()
vi.mock('@/lib/api/books', () => ({
  booksApi: {
    search: (...args: any[]) => mockSearch(...args),
  },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
}))

vi.mock('@/components/explore/book-card', () => ({
  BookCard: (props: any) => <div data-testid="book-card">{props.book.title}</div>,
}))

import { AuthorScreen } from '@/components/author/author-screen'

describe('AuthorScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders books from the PaginatedResponse.results field', async () => {
    mockSearch.mockResolvedValue({
      data: {
        results: [
          { id: 7, title: 'Book from results', author: 'Some Author', description: '', tags: [], pub_year: 2024, category_id: 2, file_url: '', file_size_mb: 0, views: 0, downloads: 0, category_name: 'History', cover_url: '/c.jpg', rating: 4 },
          { id: 8, title: 'Second result', author: 'Some Author', description: '', tags: [], pub_year: 2023, category_id: 2, file_url: '', file_size_mb: 0, views: 0, downloads: 0, category_name: 'History', cover_url: '', rating: 0 },
        ],
        total: 2,
        page: 1,
        page_size: 24,
        has_next: false,
        from_scraper: false,
      },
    })
    render(<AuthorScreen name="Some Author" />)
    await waitFor(() => {
      expect(screen.getByText('Book from results')).toBeTruthy()
    })
    expect(screen.getByText('Second result')).toBeTruthy()
    expect(screen.queryByText('author.no_books')).toBeNull()
  })

  it('shows the no-books message when results is empty', async () => {
    mockSearch.mockResolvedValue({
      data: {
        results: [],
        total: 0,
        page: 1,
        page_size: 24,
        has_next: false,
        from_scraper: false,
      },
    })
    render(<AuthorScreen name="Nobody" />)
    await waitFor(() => {
      expect(screen.getByText('author.no_books')).toBeTruthy()
    })
  })

  it('shows the load error on failure', async () => {
    mockSearch.mockRejectedValue(new Error('Network error'))
    render(<AuthorScreen name="Fail" />)
    await waitFor(() => {
      expect(screen.getByText('author.load_error')).toBeTruthy()
    })
  })

  it('passes the author name to the books search', async () => {
    mockSearch.mockResolvedValue({
      data: { results: [], total: 0, page: 1, page_size: 24, has_next: false, from_scraper: false },
    })
    render(<AuthorScreen name="Target Author" />)
    await waitFor(() => {
      expect(screen.getByText('author.no_books')).toBeTruthy()
    })
    expect(mockSearch).toHaveBeenCalledWith({ q: 'Target Author', page_size: 24 })
  })
})
