import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useCategories } from '@/lib/hooks/use-categories'

vi.mock('@/lib/api/books', () => ({
  booksApi: {
    getCategories: vi.fn(() => Promise.resolve({ data: [] })),
  },
}))

async function mockBooksApi() {
  const { booksApi } = await import('@/lib/api/books')
  return booksApi
}

describe('useCategories', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('returns loading state initially', async () => {
    const api = await mockBooksApi()
    vi.mocked(api.getCategories).mockReturnValue(new Promise(() => {}))
    const { result } = renderHook(() => useCategories())
    expect(result.current.loading).toBe(true)
    expect(result.current.categories).toEqual([])
    expect(result.current.error).toBeNull()
  })

  it('loads categories on mount and builds tree', async () => {
    const api = await mockBooksApi()
    vi.mocked(api.getCategories).mockResolvedValue({
      data: [
        { id: 1, name: 'Fiction', parent_id: null },
        { id: 2, name: 'Sci-Fi', parent_id: 1 },
        { id: 3, name: 'Non-Fiction', parent_id: null },
      ],
    } as any)

    const { result } = renderHook(() => useCategories())

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.categories).toHaveLength(3)
    expect(result.current.categoryTree).toHaveLength(2)
    expect(result.current.categoryTree[0].children).toHaveLength(1)
    expect(result.current.categoryTree[0].children![0].name).toBe('Sci-Fi')
    expect(result.current.error).toBeNull()
  })

  it('sets error on failure', async () => {
    const api = await mockBooksApi()
    vi.mocked(api.getCategories).mockRejectedValue(new Error('Failed to load'))

    const { result } = renderHook(() => useCategories())

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.error).toBe('Failed to load categories')
    expect(result.current.categories).toEqual([])
  })

  it('builds tree with orphan children as roots', async () => {
    const api = await mockBooksApi()
    vi.mocked(api.getCategories).mockResolvedValue({
      data: [
        { id: 1, name: 'Child', parent_id: 999 },
      ],
    } as any)

    const { result } = renderHook(() => useCategories())

    await waitFor(() => expect(result.current.loading).toBe(false))

    expect(result.current.categoryTree).toHaveLength(1)
    expect(result.current.categoryTree[0].name).toBe('Child')
  })

  it('provides static language options', async () => {
    const { result } = renderHook(() => useCategories())
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.languageOptions).toEqual([
      { id: 'ar', label: 'العربية' },
      { id: 'en', label: 'English' },
    ])
  })

  it('provides year bounds', async () => {
    const { result } = renderHook(() => useCategories())
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.yearBounds.min).toBe(1900)
    expect(result.current.yearBounds.max).toBe(new Date().getFullYear())
  })
})
