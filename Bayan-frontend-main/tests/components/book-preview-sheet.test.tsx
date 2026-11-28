import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BookPreviewSheet } from '@/components/explore/book-preview-sheet'
import type { BookDetail } from '@/lib/types/explore'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const book: BookDetail = {
  id: '42',
  title: 'Book Title',
  author: 'Author Name',
  category: 'History',
  categoryColor: '#3366cc',
  cover: '/cover.jpg',
  rating: 4.5,
  year: 2010,
  language: 'ar',
  publisher: 'Pub',
  pages: 320,
  fileSize: '2 MB',
  readingLevel: 'Intermediate',
  reviewsCount: 12,
  synopsis: 'A gripping synopsis.',
  description: 'Long description.',
  tags: ['tag1', 'tag2'],
  breadcrumbs: [],
  similar: [],
  related: [],
}

describe('BookPreviewSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders nothing when closed', () => {
    const { container } = render(<BookPreviewSheet book={book} open={false} onClose={vi.fn()} />)
    expect(container.querySelector('[role="dialog"]')).toBeNull()
  })

  it('renders book content when open', () => {
    render(<BookPreviewSheet book={book} open onClose={vi.fn()} />)
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('A gripping synopsis.')).toBeTruthy()
    expect(screen.getByText('tag1')).toBeTruthy()
    expect(screen.getByText('tag2')).toBeTruthy()
  })

  it('shows skeletons instead of content while loading', () => {
    render(<BookPreviewSheet book={book} open loading onClose={vi.fn()} />)
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.queryByText('A gripping synopsis.')).toBeNull()
    expect(screen.queryByText('tag1')).toBeNull()
    const busy = document.querySelectorAll('[aria-busy="true"]')
    expect(busy.length).toBe(3)
    expect(document.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
  })

  it('calls onClose when the close button is pressed', () => {
    const onClose = vi.fn()
    render(<BookPreviewSheet book={book} open onClose={onClose} />)
    fireEvent.click(screen.getByLabelText('common.close'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('does not render the collection button without a handler', () => {
    render(<BookPreviewSheet book={book} open onClose={vi.fn()} />)
    expect(screen.queryByLabelText('library.add_to_collection')).toBeNull()
  })

  it('calls onAddToCollection with the book id from the actions row', () => {
    const onAddToCollection = vi.fn()
    render(
      <BookPreviewSheet book={book} open onClose={vi.fn()} onAddToCollection={onAddToCollection} />,
    )
    fireEvent.click(screen.getByLabelText('library.add_to_collection'))
    expect(onAddToCollection).toHaveBeenCalledWith('42')
  })

  it('renders only metadata pills backed by real data (T3.3)', () => {
    const sparse: BookDetail = {
      ...book,
      pages: undefined,
      readingLevel: undefined,
      fileSize: '2 MB',
    }
    render(<BookPreviewSheet book={sparse} open onClose={vi.fn()} />)
    expect(screen.getByText('explore.file_size')).toBeTruthy()
    expect(screen.queryByText('explore.reading_level')).toBeNull()
    expect(screen.queryByText('book.pages')).toBeNull()
  })

  it('hides the whole metadata grid when no metadata is available (T3.3)', () => {
    const bare: BookDetail = { ...book, pages: undefined, readingLevel: undefined, fileSize: undefined }
    render(<BookPreviewSheet book={bare} open onClose={vi.fn()} />)
    expect(screen.queryByText('explore.reading_level')).toBeNull()
    expect(screen.queryByText('book.pages')).toBeNull()
    expect(screen.queryByText('explore.file_size')).toBeNull()
  })

  it('wires the Save button to onToggleSave with saved state (T3.3)', () => {
    const onToggleSave = vi.fn()
    render(<BookPreviewSheet book={book} open onClose={vi.fn()} onToggleSave={onToggleSave} saved />)
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }))
    expect(onToggleSave).toHaveBeenCalledWith('42')
  })
})
