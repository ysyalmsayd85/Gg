import { describe, it, expect, vi, beforeEach } from 'vitest'
import { profileApi } from '@/lib/api/profile'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('profileApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getProfile calls GET /users/me/profile', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { name: 'A', email: 'a@b.com', email_verified: true, avatar_url: '', join_date: '2024-01-01', membership: 'FREE' } })

    const result = await profileApi.getProfile()

    expect(mockGet).toHaveBeenCalledWith('/users/me/profile')
    expect(result.name).toBe('A')
  })

  it('updateProfile calls PUT /users/me/profile', async () => {
    const mockPut = vi.mocked(apiClient.put)
    mockPut.mockResolvedValue({ data: { name: 'B', email: 'a@b.com', email_verified: true, avatar_url: '', join_date: '2024-01-01', membership: 'FREE' } })

    const result = await profileApi.updateProfile({ name: 'B' })

    expect(mockPut).toHaveBeenCalledWith('/users/me/profile', { name: 'B' })
    expect(result.name).toBe('B')
  })

  it('getSessions calls GET /sessions', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { sessions: [{ id: 's1', issued_at: '', expires_at: '', is_active: true }], total: 1 } })

    const result = await profileApi.getSessions()

    expect(mockGet).toHaveBeenCalledWith('/sessions')
    expect(result.sessions).toHaveLength(1)
  })

  it('revokeSession calls DELETE /sessions/{id}', async () => {
    const mockDelete = vi.mocked(apiClient.delete)
    mockDelete.mockResolvedValue({})

    await profileApi.revokeSession('s1')

    expect(mockDelete).toHaveBeenCalledWith('/sessions/s1')
  })

  it('deleteAccount calls DELETE /users/me', async () => {
    const mockDelete = vi.mocked(apiClient.delete)
    mockDelete.mockResolvedValue({})

    await profileApi.deleteAccount()

    expect(mockDelete).toHaveBeenCalledWith('/users/me', undefined)
  })

  it('deleteAccount forwards the password in the DELETE body (FP-7.4 advisory)', async () => {
    const mockDelete = vi.mocked(apiClient.delete)
    mockDelete.mockResolvedValue({ data: { scheduled: true, purge_at: '2026-01-01T00:00:00Z' } })

    const result = await profileApi.deleteAccount('secret')

    expect(mockDelete).toHaveBeenCalledWith('/users/me', { data: { password: 'secret' } })
    expect(result).toMatchObject({ scheduled: true })
  })

  it('getStats calls GET /users/me/stats', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { stats: [{ key: 'books', label: 'Books', value: 10 }] } })

    const result = await profileApi.getStats()

    expect(mockGet).toHaveBeenCalledWith('/users/me/stats')
    expect(result.stats).toHaveLength(1)
  })

  it('getActivity calls GET /users/me/activity', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { activities: [{ id: 'a1', action: 'read', description: 'Read a book', created_at: '' }], total: 1 } })

    const result = await profileApi.getActivity()

    expect(mockGet).toHaveBeenCalledWith('/users/me/activity')
    expect(result.activities).toHaveLength(1)
  })

  it('revokeAllSessions calls DELETE /sessions', async () => {
    const mockDelete = vi.mocked(apiClient.delete)
    mockDelete.mockResolvedValue({})

    await profileApi.revokeAllSessions()

    expect(mockDelete).toHaveBeenCalledWith('/sessions')
  })
})
