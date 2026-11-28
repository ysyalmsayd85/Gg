import { describe, it, expect, beforeEach, vi } from 'vitest'
import { useGamificationStore } from '@/lib/stores/gamification-store'

vi.mock('@/lib/api/gamification', () => ({
  gamificationApi: {
    getState: vi.fn(),
    checkin: vi.fn(),
    getCheckins: vi.fn(),
  },
}))

import { gamificationApi } from '@/lib/api/gamification'

const mockState = {
  state: { current_streak: 5, longest_streak: 10, total_points: 100, last_active_date: '2024-01-15' },
  achievements: [{ key: 'first_book', title: 'First Book', description: 'Read your first book', icon: null, points: 10, earned: true }],
}

describe('gamificationStore', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useGamificationStore.getState().reset()
  })

  it('initial state is empty', () => {
    const s = useGamificationStore.getState()
    expect(s.data).toBeNull()
    expect(s.loading).toBe(false)
    expect(s.error).toBeNull()
    expect(s.checkinLoading).toBe(false)
    expect(s.lastCheckinResult).toBeNull()
  })

  it('fetchData loads gamification state', async () => {
    vi.mocked(gamificationApi.getState).mockResolvedValue({ data: mockState } as any)

    await useGamificationStore.getState().fetchData()

    const s = useGamificationStore.getState()
    expect(s.data).toEqual(mockState)
    expect(s.loading).toBe(false)
    expect(s.error).toBeNull()
  })

  it('fetchData sets error on failure', async () => {
    vi.mocked(gamificationApi.getState).mockRejectedValue(new Error('Network error'))

    await useGamificationStore.getState().fetchData()

    const s = useGamificationStore.getState()
    expect(s.error).toBe('Network error')
    expect(s.loading).toBe(false)
  })

  it('fetchData sets generic error for non-Error throws', async () => {
    vi.mocked(gamificationApi.getState).mockRejectedValue('unknown')

    await useGamificationStore.getState().fetchData()

    expect(useGamificationStore.getState().error).toBe('Failed to load gamification')
  })

  it('fetchData skips if already loading', async () => {
    vi.mocked(gamificationApi.getState).mockResolvedValue({ data: mockState } as any)
    useGamificationStore.setState({ loading: true })

    await useGamificationStore.getState().fetchData()

    expect(gamificationApi.getState).not.toHaveBeenCalled()
  })

  it('checkin updates state and returns result', async () => {
    const checkinResult = {
      state: { current_streak: 6, longest_streak: 10, total_points: 110, last_active_date: '2024-01-16' },
      checkin: { id: 'c1', checkin_date: '2024-01-16', points_earned: 10, created_at: null },
      new_achievements: ['streak_5'],
    }
    vi.mocked(gamificationApi.checkin).mockResolvedValue({ data: checkinResult } as any)
    useGamificationStore.setState({ data: mockState })

    const result = await useGamificationStore.getState().checkin()

    expect(result).toEqual(checkinResult)
    const s = useGamificationStore.getState()
    expect(s.checkinLoading).toBe(false)
    expect(s.lastCheckinResult).toEqual(checkinResult)
    expect(s.data?.state).toEqual(checkinResult.state)
  })

  it('checkin sets error on failure', async () => {
    vi.mocked(gamificationApi.checkin).mockRejectedValue(new Error('Already checked in'))

    const result = await useGamificationStore.getState().checkin()

    expect(result).toBeNull()
    expect(useGamificationStore.getState().error).toBe('Already checked in')
    expect(useGamificationStore.getState().checkinLoading).toBe(false)
  })

  it('checkin sets generic error for non-Error throws', async () => {
    vi.mocked(gamificationApi.checkin).mockRejectedValue('unknown')

    await useGamificationStore.getState().checkin()

    expect(useGamificationStore.getState().error).toBe('Check-in failed')
  })

  it('checkin returns null when data is null', async () => {
    const checkinResult = {
      state: { current_streak: 1, longest_streak: 10, total_points: 10, last_active_date: '2024-01-16' },
      checkin: { id: 'c1', checkin_date: '2024-01-16', points_earned: 10, created_at: null },
      new_achievements: [],
    }
    vi.mocked(gamificationApi.checkin).mockResolvedValue({ data: checkinResult } as any)

    const result = await useGamificationStore.getState().checkin()

    expect(result).toEqual(checkinResult)
    expect(useGamificationStore.getState().data).toBeNull()
  })

  it('reset clears all state', async () => {
    vi.mocked(gamificationApi.getState).mockResolvedValue({ data: mockState } as any)
    await useGamificationStore.getState().fetchData()

    useGamificationStore.getState().reset()

    const s = useGamificationStore.getState()
    expect(s.data).toBeNull()
    expect(s.loading).toBe(false)
    expect(s.error).toBeNull()
    expect(s.lastCheckinResult).toBeNull()
  })
})
