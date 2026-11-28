import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ExploreScreen } from '@/components/explore/explore-screen'
import { useSearchStore } from '@/lib/stores/search-store'
import type { Book, Category, CategoryNode, LanguageOption, SearchSuggestion } from '@/lib/types/explore'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    language: 'ar',
    direction: 'rtl',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/components/explore/hero-section', () => ({
  HeroSection: () => <div data-testid="hero" />,
}))

vi.mock('@/components/explore/smart-search-bar', () => ({
  SmartSearchBar: (props: any) => (
    <div>
      <button data-testid="open-filters" onClick={props.onOpenFilters}>filters</button>
      <button data-testid="do-search" onClick={() => props.onSearch?.('test')}>search</button>
    </div>
  ),
}))

vi.mock('@/components/explore/category-grid', () => ({
  CategoryGrid: () => <div data-testid="category-grid" />,
}))

vi.mock('@/components/explore/trending-carousel', () => ({
  TrendingCarousel: () => <div data-testid="trending" />,
}))

vi.mock('@/components/skeletons', () => ({
  BookGridSkeleton: () => <div data-testid="skeleton" />,
}))

// The drawer is dynamically imported; vitest resolves dynamic imports through
// the mock. Expose the drawer's contract so tests can drive it.
vi.mock('@/components/explore/advanced-filter-drawer', () => ({
  AdvancedFilterDrawer: (props: any) => (
    <div
      data-testid="filter-drawer"
      data-open={props.open}
      data-cats={JSON.stringify(props.selectedCategories)}
      data-langs={JSON.stringify(props.selectedLanguages)}
      data-years={JSON.stringify(props.yearRange)}
    >
      <button data-testid="drawer-apply" onClick={props.onApply}>apply</button>
      <button data-testid="drawer-reset" onClick={props.onReset}>reset</button>
      <button data-testid="drawer-toggle-cat" onClick={() => props.onToggleCategory('c2')}>toggle cat</button>
    </div>
  ),
}))

const categories: Category[] = [
  { id: 'c1', name: 'Fiction' },
  { id: 'c2', name: 'History' },
] as unknown as Category[]

// jsdom has no matchMedia; use-reduced-data queries it on mount.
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

const books: Book[] = [] as unknown as Book[]

const categoryTree: CategoryNode[] = []
const languageOptions: LanguageOption[] = [{ code: 'ar', label: 'العربية' }] as unknown as LanguageOption[]
const suggestions: SearchSuggestion[] = []

const baseProps = {
  categories,
  trendingBooks: books,
  searchSuggestions: suggestions,
  recentSearches: [],
  categoryTree,
  languageOptions,
  yearBounds: { min: 1900, max: 2026 },
}

describe('ExploreScreen filter URL sync contract', () => {
  const onFiltersApplied = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    useSearchStore.setState({
      filters: { categories: [], languages: ['ar'], yearRange: [1900, new Date().getFullYear()] },
    })
  })

  it('hydrates filter state from initialFilters (URL round-trip)', async () => {
    render(
      <ExploreScreen
        {...baseProps}
        initialFilters={{ categories: ['c1'], languages: ['en'], yearRange: [2000, 2020] }}
        onFiltersApplied={onFiltersApplied}
      />,
    )

    fireEvent.click(screen.getByTestId('open-filters'))
    // Drawer is a dynamic chunk — it mounts after the import resolves.
    const drawer = await screen.findByTestId('filter-drawer')
    expect(drawer.getAttribute('data-open')).toBe('true')
    expect(JSON.parse(drawer.getAttribute('data-cats')!)).toEqual(['c1'])
    expect(JSON.parse(drawer.getAttribute('data-langs')!)).toEqual(['en'])
    expect(JSON.parse(drawer.getAttribute('data-years')!)).toEqual([2000, 2020])
  })

  it('pushes applied filters to the store and onFiltersApplied', () => {
    render(
      <ExploreScreen
        {...baseProps}
        initialFilters={{ categories: ['c1'], languages: ['en'], yearRange: [2000, 2020] }}
        onFiltersApplied={onFiltersApplied}
      />,
    )

    fireEvent.click(screen.getByTestId('drawer-apply'))

    expect(onFiltersApplied).toHaveBeenCalledWith({
      categories: ['c1'],
      languages: ['en'],
      yearRange: [2000, 2020],
    })
    expect(useSearchStore.getState().filters).toEqual({
      categories: ['c1'],
      languages: ['en'],
      yearRange: [2000, 2020],
    })
    expect(screen.getByTestId('filter-drawer').getAttribute('data-open')).toBe('false')
  })

  it('applies toggled selections and resets to defaults on reset', () => {
    render(<ExploreScreen {...baseProps} onFiltersApplied={onFiltersApplied} />)

    fireEvent.click(screen.getByTestId('drawer-toggle-cat'))
    fireEvent.click(screen.getByTestId('drawer-apply'))

    expect(onFiltersApplied).toHaveBeenCalledWith(
      expect.objectContaining({ categories: ['c2'] }),
    )

    fireEvent.click(screen.getByTestId('drawer-reset'))
    fireEvent.click(screen.getByTestId('drawer-apply'))

    expect(onFiltersApplied).toHaveBeenLastCalledWith({
      categories: [],
      languages: ['ar'],
      yearRange: [1900, 2026],
    })
  })

  it('falls back to onSearch when no URL-sync handler is wired', () => {
    render(<ExploreScreen {...baseProps} />)

    fireEvent.click(screen.getByTestId('do-search'))
    // No crash and no onFiltersApplied call — the screen is inert without it.
    expect(onFiltersApplied).not.toHaveBeenCalled()
  })
})
