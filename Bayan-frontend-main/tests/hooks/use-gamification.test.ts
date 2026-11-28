import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useGamification } from '@/lib/hooks/use-gamification'
import { useGamificationStore } from '@/lib/stores/gamification-store'

vi.mock('@/lib/stores/gamification-store', () => ({
  useGamificationStore: vi.fn(),
}))

const mockFetchData = vi.fn()
const mockCheckin = vi.fn()
const mockReset = vi.fn()

const defaultStoreState = {
  data: null,
  loading: false,
  error: null,
  checkinLoading: false,
  lastCheckinResult: null,
  fetchData: mockFetchData,
  checkin: mockCheckin,
  reset: mockReset,
}

function mockStore(overrides: Partial<typeof defaultStoreState> = {}) {
  const store = { ...defaultStoreState, ...overrides }
  vi.mocked(useGamificationStore).mockImplementation(((selector: any) => {
    if (typeof selector === 'function') return selector(store)
    return store
  }) as any)
  vi.mocked(useGamificationStore).getState = (() => store) as any
}

describe('useGamification', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockStore()
  })

  it('returns null state and achievements when no data', () => {
    const { result } = renderHook(() => useGamification())

    expect(result.current.state).toBeNull()
    expect(result.current.achievements).toEqual([])
  })

  it('calls fetchData on mount when data is null and not loading', () => {
    renderHook(() => useGamification())

    expect(mockFetchData).toHaveBeenCalledTimes(1)
  })

  it('does not call fetchData when data already exists', () => {
    mockStore({
      data: {
        state: { current_streak: 5, longest_streak: 10, total_points: 100, last_active_date: '2024-01-15' },
        achievements: [{ key: 'first_book', title: 'First', description: '', icon: null, points: 10, earned: true }],
      },
    })

    renderHook(() => useGamification())

    expect(mockFetchData).not.toHaveBeenCalled()
  })

  it('does not call fetchData when already loading', () => {
    mockStore({ loading: true })

    renderHook(() => useGamification())

    expect(mockFetchData).not.toHaveBeenCalled()
  })

  it('returns state and achievements from store data', () => {
    mockStore({
      data: {
        state: { current_streak: 5, longest_streak: 10, total_points: 100, last_active_date: '2024-01-15' },
        achievements: [{ key: 'first_book', title: 'First', description: '', icon: null, points: 10, earned: true }],
      },
    })

    const { result } = renderHook(() => useGamification())

    expect(result.current.state?.current_streak).toBe(5)
    expect(result.current.achievements).toHaveLength(1)
  })

  it('checkin delegates to store checkin', async () => {
    mockCheckin.mockResolvedValue(null)
    const { result } = renderHook(() => useGamification())

    await result.current.checkin()

    expect(mockCheckin).toHaveBeenCalledTimes(1)
  })

  it('refresh delegates to store fetchData', () => {
    const { result } = renderHook(() => useGamification())

    result.current.refresh()

    expect(mockFetchData).toHaveBeenCalled()
  })

  it('reset delegates to store reset', () => {
    const { result } = renderHook(() => useGamification())

    result.current.reset()

    expect(mockReset).toHaveBeenCalled()
  })

  it('passes loading and error from store', () => {
    mockStore({ loading: true, error: 'Something broke' })

    const { result } = renderHook(() => useGamification())

    expect(result.current.loading).toBe(true)
    expect(result.current.error).toBe('Something broke')
  })

  it('passes checkinLoading and lastCheckinResult from store', () => {
    mockStore({
      checkinLoading: true,
      lastCheckinResult: {
        state: { current_streak: 1, longest_streak: 1, total_points: 10, last_active_date: null },
        checkin: { id: 'c1', checkin_date: '2024-01-16', points_earned: 10, created_at: null },
        new_achievements: [],
      },
    })

    const { result } = renderHook(() => useGamification())

    expect(result.current.checkinLoading).toBe(true)
    expect(result.current.lastCheckinResult?.checkin.id).toBe('c1')
  })
})
