import { describe, it, expect, vi, beforeEach } from 'vitest'
import { discoverApi, type DiscoverResponse } from '@/lib/api/discover'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn() },
}))

function mockApiBook(id: number) {
  return { id, title: `Book ${id}`, author: 'Author', category: 'Fiction', views: 100, cover_color: { from: '#667eea', to: '#764ba2' } }
}

describe('discoverApi', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('getAll transforms all sections', async () => {
    const apiResponse = {
      trending: [mockApiBook(1), mockApiBook(2)],
      new_arrivals: [mockApiBook(3)],
      personalized: [mockApiBook(4)],
      genres: [{ id: 1, name: 'Fiction', count: 50, cover_color: { from: '#f00', to: '#0f0' } }],
      authors: [{ name: 'Author 1', book_count: 5 }],
      seasonal: [{ id: 1, title: 'Summer Reads', books: [mockApiBook(5)] }],
    }

    vi.mocked(apiClient.get).mockResolvedValue({ data: apiResponse })

    const result: DiscoverResponse = await discoverApi.getAll()

    expect(result.trending).toHaveLength(2)
    expect(result.trending[0].id).toBe('1')
    expect(result.new_arrivals).toHaveLength(1)
    expect(result.personalized.books).toHaveLength(1)
    expect(result.personalized.based_on).toBe('Fiction')
    expect(result.genres).toHaveLength(1)
    expect(result.genres[0].from).toBe('#f00')
    expect(result.authors).toHaveLength(1)
    expect(result.authors[0].initials).toBe('A')
    expect(result.seasonal.books).toHaveLength(1)
  })

  it('getAll handles empty/null fields', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: { trending: null, new_arrivals: [], personalized: null, genres: [], authors: [], seasonal: null },
    })

    const result = await discoverApi.getAll()

    expect(result.trending).toEqual([])
    expect(result.personalized.books).toEqual([])
    expect(result.genres).toEqual([])
    expect(result.authors).toEqual([])
    expect(result.seasonal.books).toEqual([])
  })
})
