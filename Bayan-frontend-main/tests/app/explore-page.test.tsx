import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { useAuthStore } from '@/lib/stores/auth-store'

const nav = {
  searchParams: new URLSearchParams(),
  push: vi.fn(),
  replace: vi.fn(),
}

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  useSearchParams: () => nav.searchParams,
  usePathname: () => '/explore',
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/lib/hooks/use-books', () => ({
  useBooks: () => ({
    categories: [],
    trendingBooks: [],
    categoriesLoading: false,
    booksLoading: false,
    error: null,
  }),
}))

vi.mock('@/lib/hooks/use-categories', () => ({
  useCategories: () => ({
    categoryTree: [{ id: '7', name: 'فقه', count: 0, children: [] }],
    languageOptions: [{ id: 'ar', label: 'العربية' }],
    yearBounds: { min: 1900, max: 2026 },
  }),
}))

const searchMocks = {
  submitSearch: vi.fn(),
  clearSearch: vi.fn(),
  addRecentSearch: vi.fn(),
  recentSearches: [] as string[],
}

vi.mock('@/lib/hooks/use-search', () => ({
  useSearch: () => searchMocks,
}))

vi.mock('@/components/explore/explore-screen', () => ({
  ExploreScreen: () => <div data-testid="explore-screen">Explore</div>,
}))

vi.mock('@/components/explore/search-results-screen', () => ({
  SearchResultsScreen: (props: any) => (
    <div
      data-testid="search-results-screen"
      data-query={props.query}
      data-sort={props.sort}
      data-cats={JSON.stringify(props.filters.categories)}
    >
      <button data-testid="results-back" onClick={props.onBack}>back</button>
      <button data-testid="results-sort" onClick={() => props.onSortChange('year')}>sort</button>
      <button data-testid="results-filter" onClick={() => props.onFiltersApplied({ categories: ['9'], languages: ['ar'], yearRange: [1900, 2026] })}>filter</button>
    </div>
  ),
}))

vi.mock('@/components/explore/category-results', () => ({
  CategoryResults: () => <div data-testid="category-results" />,
}))

vi.mock('@/components/explore/category-browse-view', () => ({
  CategoryBrowseView: () => <div data-testid="category-browse-view" />,
}))

vi.mock('@/components/explore/book-preview-sheet', () => ({
  BookPreviewSheet: () => <div data-testid="book-preview-sheet" />,
}))

describe('explore page routing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    nav.searchParams = new URLSearchParams()
    useAuthStore.setState({ isAuthenticated: true, isInitialized: true })
  })

  it('renders the landing view when there is no query', async () => {
    const { default: ExplorePage } = await import('@/app/explore/page.client')
    render(<ExplorePage />)
    expect(screen.getByTestId('explore-screen')).toBeTruthy()
    expect(screen.queryByTestId('search-results-screen')).toBeNull()
  })

  it('renders the results view when ?q= is present', async () => {
    nav.searchParams = new URLSearchParams('q=فقه')
    const { default: ExplorePage } = await import('@/app/explore/page.client')
    render(<ExplorePage />)
    const results = screen.getByTestId('search-results-screen')
    expect(results.getAttribute('data-query')).toBe('فقه')
    expect(screen.queryByTestId('explore-screen')).toBeNull()
    expect(searchMocks.submitSearch).toHaveBeenCalledWith('فقه')
  })

  it('performs a fresh search when filters or sort change in the URL', async () => {
    nav.searchParams = new URLSearchParams('q=فقه&cats=7&sort=title')
    const { default: ExplorePage } = await import('@/app/explore/page.client')

    const utils = render(<ExplorePage />)
    expect(searchMocks.submitSearch).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('search-results-screen').getAttribute('data-sort')).toBe('title')

    nav.searchParams = new URLSearchParams('q=فقه&cats=9&sort=title')
    utils.rerender(<ExplorePage />)
    expect(searchMocks.submitSearch).toHaveBeenCalledTimes(2)
  })

  it('back link navigates to the landing view preserving filters', async () => {
    nav.searchParams = new URLSearchParams('q=فقه&cats=7&langs=en&sort=title')
    const { default: ExplorePage } = await import('@/app/explore/page.client')
    render(<ExplorePage />)

    fireEvent.click(screen.getByTestId('results-back'))

    expect(nav.push).toHaveBeenCalledWith('/explore?cats=7&langs=en')
  })

  it('sort change round-trips through the URL with filters preserved', async () => {
    nav.searchParams = new URLSearchParams('q=فقه&cats=7')
    const { default: ExplorePage } = await import('@/app/explore/page.client')
    render(<ExplorePage />)

    fireEvent.click(screen.getByTestId('results-sort'))

    expect(nav.push).toHaveBeenCalledWith('/explore?q=%D9%81%D9%82%D9%87&cats=7&sort=year')
  })

  it('applied filters round-trip through the URL with the query preserved', async () => {
    nav.searchParams = new URLSearchParams('q=فقه')
    const { default: ExplorePage } = await import('@/app/explore/page.client')
    render(<ExplorePage />)

    fireEvent.click(screen.getByTestId('results-filter'))

    expect(nav.push).toHaveBeenCalledWith('/explore?q=%D9%81%D9%82%D9%87&cats=9')
  })
})
