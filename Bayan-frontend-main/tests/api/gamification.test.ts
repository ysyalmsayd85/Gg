import { describe, it, expect, vi, beforeEach } from 'vitest'
import { gamificationApi } from '@/lib/api/gamification'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

describe('gamificationApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getState calls GET /users/me/gamification', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { state: { current_streak: 5, longest_streak: 10, total_points: 100, last_active_date: '2024-01-15' }, achievements: [] } })

    const result = await gamificationApi.getState()

    expect(mockGet).toHaveBeenCalledWith('/users/me/gamification')
    expect(result.data.state.current_streak).toBe(5)
  })

  it('checkin calls POST /users/me/gamification/checkin', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { state: { current_streak: 6, longest_streak: 10, total_points: 110, last_active_date: '2024-01-16' }, checkin: { id: 'c1', checkin_date: '2024-01-16', points_earned: 10, created_at: null }, new_achievements: [] } })

    const result = await gamificationApi.checkin()

    expect(mockPost).toHaveBeenCalledWith('/users/me/gamification/checkin')
    expect(result.data.checkin.points_earned).toBe(10)
  })

  it('getCheckins calls GET /users/me/gamification/checkins with params', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { checkins: [] } })

    await gamificationApi.getCheckins({ limit: 7 })

    expect(mockGet).toHaveBeenCalledWith('/users/me/gamification/checkins', { params: { limit: 7 } })
  })

  it('getCheckins works with no params', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { checkins: [] } })

    await gamificationApi.getCheckins()

    expect(mockGet).toHaveBeenCalledWith('/users/me/gamification/checkins', { params: undefined })
  })
})
