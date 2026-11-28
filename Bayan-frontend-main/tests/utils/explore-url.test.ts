import { describe, it, expect } from 'vitest'
import {
  buildExploreSearchQuery,
  parseExploreFilters,
  parseExploreSort,
  EXPLORE_DEFAULT_YEAR_MIN,
  EXPLORE_SORT_DEFAULT,
  type ExploreFilterState,
} from '@/lib/utils/explore-url'

const currentYear = new Date().getFullYear()

const defaultFilters: ExploreFilterState = {
  categories: [],
  languages: ['ar'],
  yearRange: [EXPLORE_DEFAULT_YEAR_MIN, currentYear],
}

describe('buildExploreSearchQuery', () => {
  it('returns empty string when everything is default', () => {
    expect(buildExploreSearchQuery(null, defaultFilters)).toBe('')
    expect(buildExploreSearchQuery('', defaultFilters)).toBe('')
    expect(buildExploreSearchQuery('  ', defaultFilters)).toBe('')
  })

  it('includes the query when present', () => {
    expect(buildExploreSearchQuery('poetry', defaultFilters)).toBe('?q=poetry')
    expect(buildExploreSearchQuery('  poetry  ', defaultFilters)).toBe('?q=poetry')
  })

  it('serializes non-default filters and omits defaults', () => {
    const filters: ExploreFilterState = {
      categories: ['3', '7'],
      languages: ['ar', 'en'],
      yearRange: [2000, 2020],
    }
    expect(buildExploreSearchQuery(null, filters)).toBe('?cats=3%2C7&langs=ar%2Cen&ymin=2000&ymax=2020')
  })

  it('combines query and filters', () => {
    const filters: ExploreFilterState = {
      categories: ['5'],
      languages: [],
      yearRange: [EXPLORE_DEFAULT_YEAR_MIN, currentYear],
    }
    expect(buildExploreSearchQuery('history', filters)).toBe('?q=history&cats=5')
  })

  it('url-encodes the query', () => {
    const query = buildExploreSearchQuery('كتب العربية', defaultFilters)
    expect(new URLSearchParams(query.replace(/^\?/, '')).get('q')).toBe('كتب العربية')
  })

  it('omits the sort param for default and relevance sorts', () => {
    expect(buildExploreSearchQuery('test', defaultFilters)).not.toContain('sort')
    expect(buildExploreSearchQuery('test', defaultFilters, 'relevance')).not.toContain('sort')
    expect(buildExploreSearchQuery('test', defaultFilters, 'bogus')).not.toContain('sort')
  })

  it('serializes non-default sort options', () => {
    expect(buildExploreSearchQuery('test', defaultFilters, 'title')).toBe('?q=test&sort=title')
    expect(buildExploreSearchQuery(null, defaultFilters, 'year')).toBe('?sort=year')
    expect(buildExploreSearchQuery('test', defaultFilters, 'rating')).toBe('?q=test&sort=rating')
  })
})

describe('parseExploreSort', () => {
  it('defaults to relevance when missing or invalid', () => {
    expect(parseExploreSort(new URLSearchParams())).toBe(EXPLORE_SORT_DEFAULT)
    expect(parseExploreSort(new URLSearchParams('sort=nope'))).toBe(EXPLORE_SORT_DEFAULT)
  })

  it('parses valid sort options', () => {
    expect(parseExploreSort(new URLSearchParams('sort=title'))).toBe('title')
    expect(parseExploreSort(new URLSearchParams('sort=year'))).toBe('year')
    expect(parseExploreSort(new URLSearchParams('q=x&sort=rating'))).toBe('rating')
    expect(parseExploreSort(new URLSearchParams('sort=relevance'))).toBe('relevance')
  })

  it('round-trips sort through buildExploreSearchQuery', () => {
    const query = buildExploreSearchQuery('test', defaultFilters, 'year')
    expect(parseExploreSort(new URLSearchParams(query.replace(/^\?/, '')))).toBe('year')
  })
})

describe('parseExploreFilters', () => {
  it('returns null when no filter params are present', () => {
    expect(parseExploreFilters(new URLSearchParams())).toBeNull()
    expect(parseExploreFilters(new URLSearchParams('q=hello'))).toBeNull()
  })

  it('parses category, language, and year params', () => {
    const params = new URLSearchParams('cats=1,2&langs=ar,en&ymin=1990&ymax=2010')
    expect(parseExploreFilters(params)).toEqual({
      categories: ['1', '2'],
      languages: ['ar', 'en'],
      yearRange: [1990, 2010],
    })
  })

  it('falls back to defaults for missing or invalid years', () => {
    const params = new URLSearchParams('cats=9')
    expect(parseExploreFilters(params)).toEqual({
      categories: ['9'],
      languages: [],
      yearRange: [EXPLORE_DEFAULT_YEAR_MIN, currentYear],
    })
    const bad = new URLSearchParams('ymin=abc&ymax=-4')
    expect(parseExploreFilters(bad)).toEqual({
      categories: [],
      languages: [],
      yearRange: [EXPLORE_DEFAULT_YEAR_MIN, currentYear],
    })
  })

  it('swaps inverted year ranges', () => {
    const params = new URLSearchParams('ymin=2020&ymax=1980')
    expect(parseExploreFilters(params)?.yearRange).toEqual([1980, 2020])
  })

  it('round-trips through buildExploreSearchQuery', () => {
    const filters: ExploreFilterState = {
      categories: ['3', '8'],
      languages: ['fr'],
      yearRange: [1950, 2005],
    }
    const query = buildExploreSearchQuery('test', filters)
    const parsed = parseExploreFilters(new URLSearchParams(query.replace(/^\?/, '')))
    expect(parsed).toEqual(filters)
  })
})
