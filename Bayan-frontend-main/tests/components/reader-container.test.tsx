import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { isFeatureEnabled } from '@/lib/feature-flags'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/lib/feature-flags', () => ({
  isFeatureEnabled: vi.fn(),
  FEATURE_FLAGS: {},
}))

const mockUseReader = vi.fn()
vi.mock('@/lib/hooks/use-reader', () => ({
  useReader: (...args: any[]) => mockUseReader(...args),
}))

vi.mock('@/lib/hooks/use-reading-sync', () => ({
  useReadingSync: () => ({ flush: vi.fn() }),
}))

vi.mock('@/components/reader/reader-screen', () => ({
  ReaderScreen: () => <div data-testid="reader-screen">Reader Screen</div>,
}))

import { ReaderContainer } from '@/components/reader/reader-container'

describe('ReaderContainer', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
  })

  it('renders loading spinner when loading', () => {
    mockUseReader.mockReturnValue({ book: null, paragraphs: [], bookmarks: [], notes: [], presets: [], loading: true, extracting: false, error: null })
    const { container } = render(<ReaderContainer bookId="1" />)
    expect(container.querySelector('.animate-spin')).toBeTruthy()
  })

  it('renders extracting UI when extracting', () => {
    mockUseReader.mockReturnValue({ book: null, paragraphs: [], bookmarks: [], notes: [], presets: [], loading: false, extracting: true, error: null })
    render(<ReaderContainer bookId="1" />)
    expect(screen.getByText('reader.loading_title')).toBeTruthy()
    expect(screen.getByText('reader.loading_desc')).toBeTruthy()
  })

  it('renders a determinate live progress bar with ETA while extracting (FP-1.4)', () => {
    mockUseReader.mockReturnValue({ book: null, paragraphs: [], bookmarks: [], notes: [], presets: [], loading: false, extracting: true, extractionProgress: 42, extractionEta: 60, error: null })
    const { container } = render(<ReaderContainer bookId="1" />)
    const bar = screen.getByRole('progressbar')
    expect(bar.getAttribute('aria-valuenow')).toBe('42')
    expect(container.querySelector('.animate-pulse')).toBeNull()
    expect(
      screen.getByText((content) => content.includes('reader.extracting_progress')),
    ).toBeTruthy()
    expect(
      screen.getByText((content, element) => element?.tagName === 'P' && content.includes('reader.extracting_eta')),
    ).toBeTruthy()
  })

  it('renders error UI when error is present', () => {
    mockUseReader.mockReturnValue({ book: null, paragraphs: [], bookmarks: [], notes: [], presets: [], loading: false, extracting: false, error: 'Something went wrong' })
    render(<ReaderContainer bookId="1" />)
    expect(screen.getByText('Something went wrong')).toBeTruthy()
  })

  it('renders error UI when book is null with no error message', () => {
    mockUseReader.mockReturnValue({ book: null, paragraphs: [], bookmarks: [], notes: [], presets: [], loading: false, extracting: false, error: null })
    render(<ReaderContainer bookId="1" />)
    expect(screen.getByText('reader.load_error')).toBeTruthy()
  })

  it('renders ReaderScreen when book is loaded', () => {
    const mockBook = { id: '1', title: 'Test Book', author: 'Author', currentPage: 1, totalPages: 100 }
    mockUseReader.mockReturnValue({ book: mockBook, paragraphs: ['p1', 'p2'], bookmarks: [], notes: [], presets: [], loading: false, extracting: false, error: null })
    render(<ReaderContainer bookId="1" />)
    expect(screen.getByTestId('reader-screen')).toBeTruthy()
  })

  it('passes bookId as undefined when null', () => {
    const mockBook = { id: '1', title: 'Test Book', author: 'Author', currentPage: 1, totalPages: 100 }
    mockUseReader.mockReturnValue({ book: mockBook, paragraphs: ['p1'], bookmarks: [], notes: [], presets: [], loading: false, extracting: false, error: null })
    render(<ReaderContainer bookId={null} />)
    expect(screen.getByTestId('reader-screen')).toBeTruthy()
  })

  it('renders the empty-content state when the book has no paragraphs (T2.3)', () => {
    const mockBook = { id: '1', title: 'Empty Book', author: '', currentPage: 1, totalPages: 0 }
    mockUseReader.mockReturnValue({ book: mockBook, paragraphs: [], pages: [], bookmarks: [], notes: [], presets: [], loading: false, extracting: false, error: null })
    render(<ReaderContainer bookId="1" />)
    expect(screen.getByText('reader.empty_content_title')).toBeTruthy()
    expect(screen.getByText('reader.empty_content_desc')).toBeTruthy()
    expect(screen.queryByTestId('reader-screen')).toBeNull()
  })
})
