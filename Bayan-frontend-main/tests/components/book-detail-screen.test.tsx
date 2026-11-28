import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BookDetailScreen } from '@/components/explore/book-detail-screen'
import type { BookDetail } from '@/lib/types/explore'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    language: 'ar',
    direction: 'rtl',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('next/image', () => ({
  default: (props: { src: string; alt?: string }) => <img src={props.src} alt={props.alt ?? ''} />,
}))

vi.mock('@/components/explore/book-card', () => ({
  BookCard: () => <div data-testid="book-card" />,
}))

const baseBook = {
  id: '42',
  title: 'Risalat al-Ghazali',
  author: 'Al-Ghazali',
  category: 'Tasawwuf',
  categoryColor: '#3366cc',
  cover: '/cover.jpg',
  rating: 4,
  year: 1100,
  reviewsCount: 3,
  synopsis: 'synopsis',
  description: 'description',
  tags: [],
  breadcrumbs: ['Tasawwuf'],
  similar: [],
  related: [],
} satisfies BookDetail

describe('BookDetailScreen placeholder honesty (T3.3)', () => {
  it('shows the author alone when the API has no publisher', () => {
    render(<BookDetailScreen book={baseBook} similarBooks={[]} />)
    expect(screen.getByText('Al-Ghazali')).toBeTruthy()
    // No dangling separator from a fabricated empty publisher.
    expect(screen.queryByText(/·\s*$/)).toBeNull()
  })

  it('omits the pages badge while the API provides no page count', () => {
    render(<BookDetailScreen book={baseBook} similarBooks={[]} />)
    expect(screen.queryByText('book.pages')).toBeNull()
    expect(screen.queryByText('explore.file_size')).toBeNull()
  })

  it('renders file size and pages only when the API provides them', () => {
    render(
      <BookDetailScreen
        book={{ ...baseBook, fileSize: '2 MB', pages: 320 }}
        similarBooks={[]}
      />,
    )
    expect(screen.getByText('explore.file_size')).toBeTruthy()
    expect(screen.getByText('book.pages')).toBeTruthy()
    // Never renders the fabricated zero.
    expect(screen.queryByText('0')).toBeNull()
  })

  it('renders no metadata badges at all when nothing is known', () => {
    const { container } = render(<BookDetailScreen book={baseBook} similarBooks={[]} />)
    expect(container.querySelectorAll('.glass').length).toBe(0)
  })

  it('renders the single similar-books carousel and skips empty rows', () => {
    render(
      <BookDetailScreen
        book={baseBook}
        similarBooks={[
          { ...baseBook, id: '7', title: 'Similar Book' },
        ]}
      />,
    )
    expect(screen.getByText('book.similar_books')).toBeTruthy()
    expect(screen.getByTestId('book-card')).toBeTruthy()
  })

  it('hides the similar-books row entirely when there are no similar books', () => {
    render(<BookDetailScreen book={baseBook} similarBooks={[]} />)
    expect(screen.queryByText('book.similar_books')).toBeNull()
  })
})
