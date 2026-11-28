export interface ExploreFilterState {
  categories: string[]
  languages: string[]
  yearRange: [number, number]
}

export const EXPLORE_DEFAULT_YEAR_MIN = 1900

export const EXPLORE_SORT_OPTIONS = ['relevance', 'title', 'year', 'rating'] as const
export type ExploreSortOption = (typeof EXPLORE_SORT_OPTIONS)[number]
export const EXPLORE_SORT_DEFAULT: ExploreSortOption = 'relevance'

export function isExploreSortOption(value: string | null | undefined): value is ExploreSortOption {
  return !!value && (EXPLORE_SORT_OPTIONS as readonly string[]).includes(value)
}

export function parseExploreSort(
  searchParams: Pick<URLSearchParams, 'get'>,
): ExploreSortOption {
  const sort = searchParams.get('sort')
  return isExploreSortOption(sort) ? sort : EXPLORE_SORT_DEFAULT
}

export function buildExploreSearchQuery(
  query: string | null | undefined,
  filters: ExploreFilterState,
  sort: string = EXPLORE_SORT_DEFAULT,
): string {
  const params = new URLSearchParams()
  const q = query?.trim()
  if (q) params.set('q', q)
  if (filters.categories.length > 0) params.set('cats', filters.categories.join(','))
  const hasLanguageFilter =
    filters.languages.length > 0 &&
    !(filters.languages.length === 1 && filters.languages[0] === 'ar')
  if (hasLanguageFilter) params.set('langs', filters.languages.join(','))
  if (filters.yearRange[0] > EXPLORE_DEFAULT_YEAR_MIN) {
    params.set('ymin', String(filters.yearRange[0]))
  }
  if (filters.yearRange[1] < new Date().getFullYear()) {
    params.set('ymax', String(filters.yearRange[1]))
  }
  if (isExploreSortOption(sort) && sort !== EXPLORE_SORT_DEFAULT) {
    params.set('sort', sort)
  }
  const serialized = params.toString()
  return serialized ? `?${serialized}` : ''
}

export function parseExploreFilters(
  searchParams: URLSearchParams,
): ExploreFilterState | null {
  const cats = searchParams.get('cats')
  const langs = searchParams.get('langs')
  const ymin = searchParams.get('ymin')
  const ymax = searchParams.get('ymax')
  if (!cats && !langs && !ymin && !ymax) return null

  const currentYear = new Date().getFullYear()
  const categories = cats ? cats.split(',').map((c) => c.trim()).filter(Boolean) : []
  const languages = langs ? langs.split(',').map((l) => l.trim()).filter(Boolean) : []
  const parsedMin = Number(ymin)
  const parsedMax = Number(ymax)
  const min = Number.isFinite(parsedMin) && parsedMin > 0 ? parsedMin : EXPLORE_DEFAULT_YEAR_MIN
  const max = Number.isFinite(parsedMax) && parsedMax > 0 ? parsedMax : currentYear
  const yearRange: [number, number] = [Math.min(min, max), Math.max(min, max)]

  return { categories, languages, yearRange }
}
