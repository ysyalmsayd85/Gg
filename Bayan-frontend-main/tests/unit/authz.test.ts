import { describe, it, expect, vi, beforeEach } from 'vitest'

// T4.3: client-side admin backend probe.
const h = vi.hoisted(() => {
  const mockApiClient = {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  }
  return { mockApiClient }
})

vi.mock('@/lib/api/client', () => ({ default: h.mockApiClient }))

import { verifyAdminBackendAccess } from '@/lib/security/authz'

beforeEach(() => {
  h.mockApiClient.get.mockReset()
})

describe('verifyAdminBackendAccess', () => {
  it('returns true when the backend confirms access (200)', async () => {
    h.mockApiClient.get.mockResolvedValue({ data: [] })
    expect(await verifyAdminBackendAccess()).toBe(true)
  })

  it('returns false on a 403 (unauthorized by backend)', async () => {
    h.mockApiClient.get.mockRejectedValue({ status: 403 })
    expect(await verifyAdminBackendAccess()).toBe(false)
  })

  it('tolerates transient/network errors (keeps cosmetic hint) — returns true', async () => {
    h.mockApiClient.get.mockRejectedValue(new Error('network'))
    expect(await verifyAdminBackendAccess()).toBe(true)
  })
})
