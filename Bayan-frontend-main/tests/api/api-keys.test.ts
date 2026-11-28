import { describe, it, expect, vi, beforeEach } from 'vitest'
import { apiKeysApi } from '@/lib/api/api-keys'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('apiKeysApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list calls GET /api-keys', async () => {
    const mockGet = vi.mocked(apiClient.get)
    const keys = { keys: [{ id: 'k1', name: 'Dev', key_prefix: 'bay_abc', scopes: ['books:read'], is_active: true, created_at: '', last_used_at: null }] }
    mockGet.mockResolvedValue({ data: keys })

    const result = await apiKeysApi.list()

    expect(mockGet).toHaveBeenCalledWith('/api-keys')
    expect(result).toHaveLength(1)
    expect(result[0].name).toBe('Dev')
  })

  it('create calls POST /api-keys', async () => {
    const mockPost = vi.mocked(apiClient.post)
    const created = { key_id: 'k1', plaintext_key: 'bay_xxxx', key_prefix: 'bay_abc', name: 'Dev', scopes: ['books:read'] }
    mockPost.mockResolvedValue({ data: created })

    const result = await apiKeysApi.create('Dev')

    expect(mockPost).toHaveBeenCalledWith('/api-keys', { name: 'Dev', scopes: ['books:read'] })
    expect(result.plaintext_key).toBe('bay_xxxx')
  })

  it('revoke calls DELETE /api-keys/{id}', async () => {
    const mockDelete = vi.mocked(apiClient.delete)
    mockDelete.mockResolvedValue({})

    await apiKeysApi.revoke('k1')

    expect(mockDelete).toHaveBeenCalledWith('/api-keys/k1')
  })
})
