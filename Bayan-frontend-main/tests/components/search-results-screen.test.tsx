import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const searchState = {
  results: [] as any[],
  totalResults: 0,
  isLoading: false,
  hasNext: false,
  error: null as string | null,
  loadMore: vi.fn(),
  retrySearch: vi.fn(),
}

vi.mock('@/lib/hooks/use-search', () => ({
  useSearch: () => searchState,
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    language: 'ar',
    direction: 'rtl',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/lib/hooks/use-infinite-scroll', () => ({
  useInfiniteScroll: () => ({ current: null }),
}))

vi.mock('@/components/explore/book-card', () => ({
  BookCard: (props: any) => (
    <div data-testid="book-card" data-id={props.book.id}>{props.book.title}</div>
  ),
}))

vi.mock('@/components/explore/advanced-filter-drawer', () => ({
  AdvancedFilterDrawer: (props: any) => (
    <div data-testid="filter-drawer" data-open={props.open}>
      <button data-testid="drawer-toggle-cat" onClick={() => props.onToggleCategory('c9')}>toggle</button>
      <button data-testid="drawer-apply" onClick={props.onApply}>apply</button>
    </div>
  ),
}))

import { SearchResultsScreen } from '@/components/explore/search-results-screen'
import type { BookOut } from '@/lib/types/api'
import type { CategoryNode, LanguageOption } from '@/lib/types/explore'

function makeBook(overrides: Partial<BookOut> = {}): BookOut {
  return {
    id: 1,
    title: 'الفقه المبسط',
    author: 'مؤلف',
    description: '',
    tags: [],
    pub_year: 2020,
    category_id: 7,
    category_name: 'فقه',
    file_url: '',
    file_size_mb: 1,
    views: 0,
    downloads: 0,
    ...overrides,
  } as BookOut
}

const categoryTree: CategoryNode[] = [
  { id: '7', name: 'فقه', count: 0, children: [] },
]

const languageOptions: LanguageOption[] = [
  { id: 'ar', label: 'العربية' },
  { id: 'en', label: 'English' },
]

const currentYear = new Date().getFullYear()

const baseFilters = {
  categories: [] as string[],
  languages: ['ar'],
  yearRange: [1900, currentYear] as [number, number],
}

const baseProps = {
  query: 'فقه',
  sort: 'relevance',
  filters: baseFilters,
  categoryTree,
  languageOptions,
  onBack: vi.fn(),
  onSortChange: vi.fn(),
  onFiltersApplied: vi.fn(),
  onOpenBook: vi.fn(),
}

describe('SearchResultsScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    searchState.results = []
    searchState.totalResults = 0
    searchState.isLoading = false
    searchState.hasNext = false
    searchState.error = null
  })

  it('renders the result grid and count header', () => {
    searchState.results = [makeBook(), makeBook({ id: 2, title: 'كتاب آخر' })]
    searchState.totalResults = 42

    render(<SearchResultsScreen {...baseProps} />)

    expect(screen.getAllByTestId('book-card')).toHaveLength(2)
    expect(screen.getByText('الفقه المبسط')).toBeTruthy()
    expect(screen.getByText('explore.results_for')).toBeTruthy()
    expect(screen.getByText('explore.results_count')).toBeTruthy()
  })

  it('shows an empty state when nothing matched', () => {
    render(<SearchResultsScreen {...baseProps} />)

    expect(screen.getByText('explore.no_results_for')).toBeTruthy()
    expect(screen.getByText('explore.no_results_hint')).toBeTruthy()
    expect(screen.queryByTestId('book-card')).toBeNull()
  })

  it('shows skeletons while the first page loads', () => {
    searchState.isLoading = true

    const { container } = render(<SearchResultsScreen {...baseProps} />)

    expect(container.querySelector('.animate-pulse')).toBeTruthy()
    expect(screen.queryByTestId('book-card')).toBeNull()
  })

  it('shows a fatal error state with retry when the first page fails', () => {
    searchState.error = 'boom'

    render(<SearchResultsScreen {...baseProps} />)

    expect(screen.getByRole('alert')).toBeTruthy()
    fireEvent.click(screen.getByText('common.retry'))
    expect(searchState.retrySearch).toHaveBeenCalledTimes(1)
  })

  it('offers load more when another page exists and calls loadMore', () => {
    searchState.results = [makeBook()]
    searchState.hasNext = true

    render(<SearchResultsScreen {...baseProps} />)

    const button = screen.getByText('explore.load_more')
    fireEvent.click(button)
    expect(searchState.loadMore).toHaveBeenCalledTimes(1)
  })

  it('emits the chosen sort option', () => {
    render(<SearchResultsScreen {...baseProps} />)

    fireEvent.change(screen.getByLabelText('explore.sort_label'), {
      target: { value: 'title' },
    })
    expect(baseProps.onSortChange).toHaveBeenCalledWith('title')
  })

  it('shows applied-filter chips and removes them', () => {
    searchState.results = [makeBook()]
    render(
      <SearchResultsScreen
        {...baseProps}
        filters={{
          categories: ['7'],
          languages: ['ar', 'en'],
          yearRange: [2000, 2020],
        }}
      />,
    )

    const removeButtons = screen.getAllByLabelText('explore.remove_filter')
    expect(removeButtons).toHaveLength(4)

    fireEvent.click(removeButtons[0])
    expect(baseProps.onFiltersApplied).toHaveBeenCalledWith(
      expect.objectContaining({ categories: [] }),
    )

    fireEvent.click(removeButtons[1])
    expect(baseProps.onFiltersApplied).toHaveBeenLastCalledWith(
      expect.objectContaining({ languages: ['en'] }),
    )

    fireEvent.click(removeButtons[3])
    expect(baseProps.onFiltersApplied).toHaveBeenLastCalledWith(
      expect.objectContaining({ yearRange: [1900, currentYear] }),
    )
  })

  it('opens the filter drawer, applies selections, and closes it', () => {
    searchState.results = [makeBook()]
    render(<SearchResultsScreen {...baseProps} />)

    fireEvent.click(screen.getByLabelText('explore.advanced_filters'))
    expect(screen.getByTestId('filter-drawer').getAttribute('data-open')).toBe('true')

    fireEvent.click(screen.getByTestId('drawer-toggle-cat'))
    fireEvent.click(screen.getByTestId('drawer-apply'))

    expect(baseProps.onFiltersApplied).toHaveBeenCalledWith({
      categories: ['c9'],
      languages: ['ar'],
      yearRange: [1900, currentYear],
    })
    expect(screen.getByTestId('filter-drawer').getAttribute('data-open')).toBe('false')
  })
})
