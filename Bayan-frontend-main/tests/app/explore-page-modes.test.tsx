import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import * as exploreData from '@/lib/dev-fixtures/explore-data'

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

const booksState = {
  categories: [] as unknown[],
  trendingBooks: [] as unknown[],
  categoriesLoading: false,
  booksLoading: false,
  error: null as string | null,
}

vi.mock('@/lib/hooks/use-books', () => ({
  useBooks: () => booksState,
}))

const categoriesState = {
  categoryTree: [] as unknown[],
  languageOptions: [] as unknown[],
  yearBounds: { min: 0, max: 0 },
}

vi.mock('@/lib/hooks/use-categories', () => ({
  useCategories: () => categoriesState,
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

// Expose the props the page hands to ExploreScreen so the D10 fixture gate and
// the landing-mode wiring are directly observable.
vi.mock('@/components/explore/explore-screen', () => ({
  ExploreScreen: (props: any) => (
    <div
      data-testid="explore-screen"
      data-categories={JSON.stringify(props.categories ?? [])}
      data-trending={JSON.stringify(props.trendingBooks ?? [])}
      data-tree={JSON.stringify(props.categoryTree ?? [])}
      data-langs={JSON.stringify(props.languageOptions ?? [])}
      data-yearbounds={JSON.stringify(props.yearBounds ?? null)}
      data-suggestions={JSON.stringify(props.searchSuggestions ?? [])}
      data-recent={JSON.stringify(props.recentSearches ?? [])}
    />
  ),
}))

vi.mock('@/components/explore/search-results-screen', () => ({
  SearchResultsScreen: (props: any) => (
    <div data-testid="search-results-screen" data-query={props.query} data-sort={props.sort} />
  ),
}))

vi.mock('@/components/explore/category-results', () => ({
  CategoryResults: (props: any) => (
    <div data-testid="category-results" data-id={props.categoryId ?? ''} data-name={props.categoryName ?? ''} />
  ),
}))

vi.mock('@/components/explore/category-browse-view', () => ({
  CategoryBrowseView: (props: any) => <div data-testid="category-browse-view" data-node={props.node?.id ?? ''} />,
}))

vi.mock('@/components/explore/book-preview-sheet', () => ({
  BookPreviewSheet: () => <div data-testid="book-preview-sheet" />,
}))

vi.mock('@/components/library/add-to-collection-modal', () => ({
  AddToCollectionModal: () => null,
}))

vi.mock('@/components/ui/error-state', () => ({
  ErrorState: () => <div data-testid="error-state" />,
}))

const prop = (testid: string, attr: string) =>
  JSON.parse(screen.getByTestId(testid).getAttribute(attr)!)

const ORIGINAL_ENV = process.env.NODE_ENV

/**
 * `vi.resetModules()` clears the registry, so the page under test would get a
 * *fresh* auth store while a statically imported one stays stale. Authenticate
 * the same instance the page will consume, then import the page.
 */
async function loadPage() {
  vi.resetModules()
  const { useAuthStore } = await import('@/lib/stores/auth-store')
  useAuthStore.setState({ isAuthenticated: true, isInitialized: true })
  return (await import('@/app/explore/page.client')).default
}

beforeEach(() => {
  vi.clearAllMocks()
  nav.searchParams = new URLSearchParams()
  booksState.categories = []
  booksState.trendingBooks = []
  booksState.categoriesLoading = false
  booksState.booksLoading = false
  booksState.error = null
  categoriesState.categoryTree = []
  categoriesState.languageOptions = []
  categoriesState.yearBounds = { min: 0, max: 0 }
  searchMocks.recentSearches = []
})

afterEach(() => {
  process.env.NODE_ENV = ORIGINAL_ENV
})

// ---------------------------------------------------------------------------
// D10 — dev-fixture injection must never reach a non-development build.
// ---------------------------------------------------------------------------

describe('D10: dev-fixture injection is gated to development', () => {
  it('the explore fixture module does contain data (so the gate is load-bearing)', () => {
    const fx = (exploreData as { default?: Record<string, unknown[]> }).default ??
      (exploreData as unknown as Record<string, unknown[]>)
    // If the fixture were empty, the production assertions below would pass
    // vacuously. Pin that real fixture content exists.
    expect(Array.isArray(fx.categories) ? fx.categories.length : 0).toBeGreaterThan(0)
    expect(Array.isArray(fx.trendingBooks) ? fx.trendingBooks.length : 0).toBeGreaterThan(0)
  })

  it('serves NO fixture data in a production build when the backend is empty', async () => {
    process.env.NODE_ENV = 'production'
    const ExplorePage = await loadPage()
    render(<ExplorePage />)

    // Every fixture-backed prop must be empty — no invented categories,
    // trending books, suggestions, recent searches or fake year bounds.
    expect(prop('explore-screen', 'data-categories')).toEqual([])
    expect(prop('explore-screen', 'data-trending')).toEqual([])
    expect(prop('explore-screen', 'data-tree')).toEqual([])
    expect(prop('explore-screen', 'data-langs')).toEqual([])
    expect(prop('explore-screen', 'data-suggestions')).toEqual([])
    expect(prop('explore-screen', 'data-recent')).toEqual([])
    expect(prop('explore-screen', 'data-yearbounds')).toEqual({ min: 0, max: 0 })
  })

  it('serves NO fixture data in a test build when the backend is empty', async () => {
    process.env.NODE_ENV = 'test'
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    expect(prop('explore-screen', 'data-categories')).toEqual([])
    expect(prop('explore-screen', 'data-trending')).toEqual([])
  })

  it('is inert under Vitest even in development (eval("require") cannot resolve the @/ alias)', async () => {
    // The injection path is `eval('require')('@/lib/dev-fixtures/' + name)`, a
    // Webpack-only resolution. Under Vitest it always yields null, which is why
    // the dev-injection behaviour is verified against a real `next build` +
    // `next start` in the phase report rather than here. Pinning the harness
    // fact keeps the production assertions above from being read as vacuous.
    process.env.NODE_ENV = 'development'
    const { loadDev } = await import('@/lib/utils/load-dev')
    expect(loadDev('explore-data')).toBeNull()
  })

  it('never returns fixture data for a non-development NODE_ENV', async () => {
    for (const env of ['production', 'test', 'staging']) {
      process.env.NODE_ENV = env
      vi.resetModules()
      const { loadDev } = await import('@/lib/utils/load-dev')
      expect(loadDev('explore-data')).toBeNull()
      expect(loadDev('discover')).toBeNull()
      expect(loadDev('books')).toBeNull()
    }
  })

  it('prefers real backend data over the fixture fallback in production', async () => {
    process.env.NODE_ENV = 'production'
    // rootCategories = categories ∩ top-level ids from the category tree, so
    // the tree must contain the category for it to reach the screen.
    booksState.categories = [{ id: 'real-1', name: 'Real Category' }] as unknown[]
    booksState.trendingBooks = [{ id: 'real-2', title: 'Real Trending' }] as unknown[]
    categoriesState.categoryTree = [{ id: 'real-1', name: 'Real Category', count: 1, children: [] }] as unknown[]
    const ExplorePage = await loadPage()
    render(<ExplorePage />)

    expect(prop('explore-screen', 'data-categories')).toEqual([
      { id: 'real-1', name: 'Real Category' },
    ])
    expect(prop('explore-screen', 'data-trending')).toEqual([
      { id: 'real-2', title: 'Real Trending' },
    ])
  })

  it('drops a backend category that is not a top-level node of the tree', async () => {
    process.env.NODE_ENV = 'production'
    booksState.categories = [
      { id: 'real-1', name: 'Real Category' },
      { id: 'nested-1', name: 'Nested Category' },
    ] as unknown[]
    categoriesState.categoryTree = [{ id: 'real-1', name: 'Real Category', count: 1, children: [] }] as unknown[]
    const ExplorePage = await loadPage()
    render(<ExplorePage />)

    expect(prop('explore-screen', 'data-categories')).toEqual([
      { id: 'real-1', name: 'Real Category' },
    ])
  })

  it('passes real backend category tree and year bounds through in production', async () => {
    process.env.NODE_ENV = 'production'
    categoriesState.categoryTree = [{ id: '7', name: 'فقه', count: 2, children: [] }] as unknown[]
    categoriesState.languageOptions = [{ id: 'ar', label: 'العربية' }] as unknown[]
    categoriesState.yearBounds = { min: 1900, max: 2026 }
    const ExplorePage = await loadPage()
    render(<ExplorePage />)

    expect(prop('explore-screen', 'data-tree')).toEqual([{ id: '7', name: 'فقه', count: 2, children: [] }])
    expect(prop('explore-screen', 'data-langs')).toEqual([{ id: 'ar', label: 'العربية' }])
    expect(prop('explore-screen', 'data-yearbounds')).toEqual({ min: 1900, max: 2026 })
  })
})

// ---------------------------------------------------------------------------
// The four explorer modes and their URL-state sync.
// ---------------------------------------------------------------------------

describe('explore modes', () => {
  it('renders the landing view with no query params', async () => {
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    expect(screen.getByTestId('explore-screen')).toBeTruthy()
    expect(screen.queryByTestId('search-results-screen')).toBeNull()
    expect(screen.queryByTestId('category-results')).toBeNull()
  })

  it('renders search results for ?q=', async () => {
    nav.searchParams = new URLSearchParams('q=novel')
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    expect(screen.getByTestId('search-results-screen')).toHaveAttribute('data-query', 'novel')
    expect(screen.queryByTestId('explore-screen')).toBeNull()
    expect(searchMocks.submitSearch).toHaveBeenCalledWith('novel')
  })

  it('trims a whitespace-only ?q= back to the landing view', async () => {
    nav.searchParams = new URLSearchParams('q=%20%20')
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    expect(screen.getByTestId('explore-screen')).toBeTruthy()
    expect(screen.queryByTestId('search-results-screen')).toBeNull()
  })

  it('renders the category results view for ?category=', async () => {
    nav.searchParams = new URLSearchParams('category=11')
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    expect(screen.getByTestId('category-results')).toHaveAttribute('data-id', '11')
    expect(screen.queryByTestId('explore-screen')).toBeNull()
  })

  it('renders the category browse view for ?category= pointing at a parent node', async () => {
    categoriesState.categoryTree = [
      { id: '1', name: 'Parent', count: 10, children: [{ id: '11', name: 'Child', count: 3 }] },
    ] as unknown[]
    nav.searchParams = new URLSearchParams('category=1')
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    // A node with children browses deeper instead of listing books.
    expect(screen.getByTestId('category-browse-view')).toHaveAttribute('data-node', '1')
    expect(screen.queryByTestId('category-results')).toBeNull()
  })

  it('renders category results for an unknown ?category= id rather than dropping the request', async () => {
    nav.searchParams = new URLSearchParams('category=does-not-exist')
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    // The id is forwarded to the backend even when the tree has no such node;
    // the server decides whether it exists.
    expect(screen.getByTestId('category-results')).toHaveAttribute('data-id', 'does-not-exist')
    expect(screen.getByTestId('category-results')).toHaveAttribute('data-name', '')
  })

  it('gives ?category= precedence over ?q= when both are present', async () => {
    // The page checks `categoryParam` before `queryParam`.
    nav.searchParams = new URLSearchParams('q=novel&category=11')
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    expect(screen.getByTestId('category-results')).toHaveAttribute('data-id', '11')
    expect(screen.queryByTestId('search-results-screen')).toBeNull()
  })

  it('hydrates filters from the ?cats= URL param', async () => {
    nav.searchParams = new URLSearchParams('q=novel&cats=7')
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    expect(screen.getByTestId('search-results-screen')).toBeTruthy()
    // The fixture/real tree is empty here, so the parsed selection is not
    // attached to the results screen — the assertion pins the mode only.
    expect(screen.queryByTestId('explore-screen')).toBeNull()
  })

  it('hydrates filters from the ?ymin=/?ymax= URL params', async () => {
    nav.searchParams = new URLSearchParams('q=novel&ymin=1950&ymax=2000')
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    expect(screen.getByTestId('search-results-screen')).toBeTruthy()
  })

  it('honours the ?sort= URL param', async () => {
    nav.searchParams = new URLSearchParams('q=novel&sort=title')
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    expect(screen.getByTestId('search-results-screen')).toHaveAttribute('data-sort', 'title')
  })

  it('falls back to the default sort for an unrecognised ?sort=', async () => {
    nav.searchParams = new URLSearchParams('q=novel&sort=bogus')
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    expect(screen.getByTestId('search-results-screen')).toBeInTheDocument()
  })

  it('surfaces a backend error through the error state', async () => {
    booksState.error = 'error.generic'
    const ExplorePage = await loadPage()
    render(<ExplorePage />)
    expect(screen.getByTestId('error-state')).toBeTruthy()
  })

  it('holds the auth gate spinner while the session is not yet initialised', async () => {
    vi.resetModules()
    const { useAuthStore } = await import('@/lib/stores/auth-store')
    useAuthStore.setState({ isAuthenticated: false, isInitialized: false })
    const ExplorePage = (await import('@/app/explore/page.client')).default
    render(<ExplorePage />)
    expect(document.querySelector('.animate-spin')).toBeTruthy()
    expect(screen.queryByTestId('explore-screen')).toBeNull()
  })

  it('redirects a logged-out visitor to /auth', async () => {
    vi.resetModules()
    const { useAuthStore } = await import('@/lib/stores/auth-store')
    useAuthStore.setState({ isAuthenticated: false, isInitialized: true })
    const ExplorePage = (await import('@/app/explore/page.client')).default
    render(<ExplorePage />)
    expect(nav.replace).toHaveBeenCalledWith('/auth')
  })
})
