import { describe, it, expect, vi, beforeEach } from 'vitest'
import { rolesApi } from '@/lib/api/roles'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn() },
}))

describe('rolesApi', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('getPermissions returns string array from permissions field', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { permissions: ['books:read', 'users:manage'] } })
    const result = await rolesApi.getPermissions()
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/roles/permissions')
    expect(result).toEqual(['books:read', 'users:manage'])
  })

  it('getPermissions extracts role slugs from roles field', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { roles: [{ slug: 'admin' }, { slug: 'user' }], permissions: [] } })
    const result = await rolesApi.getPermissions()
    expect(result).toContain('admin')
    expect(result).toContain('user')
  })

  it('getPermissions returns role names from roles string array', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { roles: ['admin', 'moderator'], permissions: [] } })
    const result = await rolesApi.getPermissions()
    expect(result).toEqual(['admin', 'moderator'])
  })

  it('getPermissions returns empty array for non-admin', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { permissions: [] } })
    const result = await rolesApi.getPermissions()
    expect(result).toEqual([])
  })

  it('getPermissions handles plain array response', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: ['admin', 'user'] })
    const result = await rolesApi.getPermissions()
    expect(result).toEqual(['admin', 'user'])
  })

  it('getPermissions returns empty array for unexpected shape', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { foo: 'bar' } })
    const result = await rolesApi.getPermissions()
    expect(result).toEqual([])
  })
})
