import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useDiscoverStore } from '@/lib/stores/discover-store'

vi.mock('@/lib/api/discover', () => ({
  discoverApi: {
    getAll: vi.fn(),
  },
}))

describe('useDiscoverStore', () => {
  beforeEach(() => {
    useDiscoverStore.setState({
      trendingRow: { id: 'trending', title: 'الكتب الشائعة', books: [] },
      newArrivalsRow: { id: 'new', title: 'أحدث الإضافات', books: [] },
      personalizedRow: { id: 'personal', basedOn: '', books: [] },
      genres: [],
      authors: [],
      seasonalSection: { id: '', eyebrow: '', title: '', description: '', from: '', to: '', books: [] },
      loading: false,
      error: null,
    })
  })

  it('has correct initial empty state', () => {
    const state = useDiscoverStore.getState()
    expect(state.trendingRow.books).toEqual([])
    expect(state.personalizedRow.basedOn).toBe('')
    expect(state.loading).toBe(false)
    expect(state.error).toBeNull()
  })

  it('fetchAll sets loading and data on success', async () => {
    const { discoverApi } = await import('@/lib/api/discover')
    vi.mocked(discoverApi.getAll).mockResolvedValue({
      trending: [{ id: '1', title: 'T1', author: 'A', genre: 'Fiction', cover: '/c.jpg', coverAccent: '#t' }],
      new_arrivals: [],
      personalized: { based_on: 'Science', books: [{ id: '2', title: 'T2', author: 'A', genre: 'Science', cover: '/c.jpg', coverAccent: '#t' }] },
      genres: [{ id: '1', name: 'Fiction', description: 'Fic', from: '#f', to: '#t', count: 10 }],
      authors: [{ id: 'a1', name: 'Author', initials: 'A', color: '#f', book_count: 3, era: 'modern' }],
      seasonal: { id: 's1', eyebrow: 'Summer', title: 'Summer Reads', description: 'Hot', from: '#from', to: '#to', books: [] },
    })

    await useDiscoverStore.getState().fetchAll()

    const state = useDiscoverStore.getState()
    expect(state.loading).toBe(false)
    expect(state.error).toBeNull()
    expect(state.trendingRow.books).toHaveLength(1)
    expect(state.trendingRow.books[0].id).toBe('1')
    expect(state.personalizedRow.basedOn).toBe('Science')
    expect(state.genres).toHaveLength(1)
    expect(state.seasonalSection.title).toBe('Summer Reads')
  })

  it('fetchAll sets error on failure', async () => {
    const { discoverApi } = await import('@/lib/api/discover')
    vi.mocked(discoverApi.getAll).mockRejectedValue(new Error('Network error'))

    await useDiscoverStore.getState().fetchAll()

    const state = useDiscoverStore.getState()
    expect(state.loading).toBe(false)
    expect(state.error).toBe('Network error')
  })
})
