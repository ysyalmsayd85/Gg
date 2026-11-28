import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ExploreScreen } from '@/components/explore/explore-screen'
import type { Book } from '@/lib/types/explore'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    language: 'ar',
    direction: 'rtl',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const mockGetSavedBooks = vi.fn()
const mockSaveBook = vi.fn()
const mockUnsaveBook = vi.fn()

vi.mock('@/lib/api/library', () => ({
  libraryApi: {
    getSavedBooks: (...args: unknown[]) => mockGetSavedBooks(...args),
    saveBook: (...args: unknown[]) => mockSaveBook(...args),
    unsaveBook: (...args: unknown[]) => mockUnsaveBook(...args),
  },
}))

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}))

// Expose the screen's save contract through the carousel boundary.
let carouselProps: { books: Book[]; onToggleSave: (id: string) => void }
vi.mock('@/components/explore/trending-carousel', () => ({
  TrendingCarousel: (props: typeof carouselProps) => {
    carouselProps = props
    return (
      <div data-testid="trending">
        <button data-testid="save-b1" onClick={() => props.onToggleSave('b1')}>save b1</button>
      </div>
    )
  },
}))

vi.mock('@/components/explore/hero-section', () => ({ HeroSection: () => <div /> }))
vi.mock('@/components/explore/smart-search-bar', () => ({ SmartSearchBar: () => <div /> }))
vi.mock('@/components/explore/category-grid', () => ({ CategoryGrid: () => <div /> }))
vi.mock('@/components/skeletons', () => ({ BookGridSkeleton: () => <div /> }))
vi.mock('@/components/explore/advanced-filter-drawer', () => ({ AdvancedFilterDrawer: () => <div /> }))

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

const trending: Book[] = [
  { id: 'b1', title: 'A', author: 'X', category: '', categoryColor: '#000', cover: '', rating: 0, year: 2020 },
  { id: 'b2', title: 'B', author: 'Y', category: '', categoryColor: '#000', cover: '', rating: 0, year: 2021 },
]

function renderScreen() {
  return render(
    <ExploreScreen
      categories={[]}
      trendingBooks={trending}
      searchSuggestions={[]}
      recentSearches={[]}
      categoryTree={[]}
      languageOptions={[]}
      yearBounds={{ min: 1900, max: 2026 }}
    />,
  )
}

describe('ExploreScreen trending saves (T3.3)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetSavedBooks.mockResolvedValue([])
    mockSaveBook.mockResolvedValue(undefined)
    mockUnsaveBook.mockResolvedValue(undefined)
  })

  it('hydrates the real saved state from the backend', async () => {
    mockGetSavedBooks.mockResolvedValue([{ id: 'b2' }, { id: 'other' }])

    renderScreen()

    await waitFor(() => {
      expect(carouselProps.books.find((b) => b.id === 'b2')?.saved).toBe(true)
    })
    expect(carouselProps.books.find((b) => b.id === 'b1')?.saved).toBe(false)
  })

  it('persists a save optimistically through the library API', async () => {
    renderScreen()

    fireEvent.click(screen.getByTestId('save-b1'))

    await waitFor(() => {
      expect(mockSaveBook).toHaveBeenCalledWith('b1')
    })
    await waitFor(() => {
      expect(carouselProps.books.find((b) => b.id === 'b1')?.saved).toBe(true)
    })
    expect(mockUnsaveBook).not.toHaveBeenCalled()
  })

  it('rolls back the optimistic flip and surfaces an error when the API fails', async () => {
    const { toast } = await import('sonner')
    mockSaveBook.mockRejectedValue(new Error('offline'))

    renderScreen()

    fireEvent.click(screen.getByTestId('save-b1'))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('explore.save_error')
    })
    expect(carouselProps.books.find((b) => b.id === 'b1')?.saved).toBe(false)
  })
})
