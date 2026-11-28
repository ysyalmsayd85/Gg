import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'

const mockFetchAll = vi.fn()

vi.mock('@/lib/stores/discover-store', () => ({
  useDiscoverStore: (selector: any) => selector({
    trendingRow: {
      title: 'Trending',
      books: [
        { id: 1, title: 'Book 1', author: 'Author 1', cover: '/cover1.jpg' },
        { id: 2, title: 'Book 2', author: 'Author 2', cover: '/cover2.jpg' },
      ],
    },
    newArrivalsRow: null,
    personalizedRow: null,
    genres: {},
    authors: [],
    seasonalSection: null,
    loading: false,
    error: null,
    fetchAll: mockFetchAll,
  }),
}))

import { useDiscover } from '@/lib/hooks/use-discover'

const postMessage = vi.fn()

describe('useDiscover', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    globalThis.window = { ...globalThis.window, postMessage: vi.fn() } as any
    Object.defineProperty(globalThis, 'navigator', {
      value: {
        serviceWorker: {
          controller: { postMessage },
        },
      },
      writable: true,
    })
  })

  it('returns discover data from store', () => {
    const { result } = renderHook(() => useDiscover())
    expect(result.current.trendingRow).toBeDefined()
    expect(result.current.trendingRow?.books).toHaveLength(2)
    expect(result.current.loading).toBe(false)
    expect(result.current.error).toBe(null)
  })

  it('returns null for rows that do not exist', () => {
    const { result } = renderHook(() => useDiscover())
    expect(result.current.newArrivalsRow).toBeNull()
    expect(result.current.personalizedRow).toBeNull()
  })

  it('calls fetchAll on mount', () => {
    renderHook(() => useDiscover())
    expect(mockFetchAll).toHaveBeenCalledOnce()
  })

  it('caches books via service worker', () => {
    renderHook(() => useDiscover())
    expect(postMessage).toHaveBeenCalledWith({
      type: 'CACHE_BOOKS',
      baseUrl: 'http://localhost:8000/api/v1',
      books: [
        { id: '1', title: 'Book 1', author: 'Author 1', cover: '/cover1.jpg' },
        { id: '2', title: 'Book 2', author: 'Author 2', cover: '/cover2.jpg' },
      ],
    })
  })

  it('does not cache when no service worker controller', () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: { serviceWorker: { controller: null } },
      writable: true,
    })
    renderHook(() => useDiscover())
    expect(postMessage).not.toHaveBeenCalled()
  })
})
