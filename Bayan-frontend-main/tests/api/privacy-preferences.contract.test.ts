import { describe, it, expect, vi, beforeEach } from 'vitest'

// T4: contract test for the PRIVACY_PREFERENCES pending backend contract
// (GET/PUT /users/me/preferences). Runs without a live backend by mocking the
// shared axios client.

type Call = { method: string; url: string; data?: unknown }

const h = vi.hoisted(() => {
  const calls: Call[] = []
  const mockApiClient = {
    get: vi.fn((url: string) => {
      calls.push({ method: 'get', url })
      return Promise.resolve({ data: { prefs: {} } })
    }),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn((url: string, data?: unknown) => {
      calls.push({ method: 'put', url, data })
      return Promise.resolve({ data: { prefs: {} } })
    }),
    delete: vi.fn(),
  }
  return { calls, mockApiClient }
})

vi.mock('@/lib/api/client', () => ({ default: h.mockApiClient }))

import { accountApi } from '@/lib/api/account'

beforeEach(() => {
  h.calls.length = 0
})

describe('PRIVACY_PREFERENCES contract', () => {
  it('getPreferences → GET /users/me/preferences', async () => {
    await accountApi.getPreferences()
    expect(h.calls.some((c) => c.method === 'get' && c.url === '/users/me/preferences')).toBe(true)
  })

  it('updatePreferences → PUT /users/me/preferences with prefs envelope', async () => {
    await accountApi.updatePreferences({ prefs: { email_updates: false, analytics_opt_out: true } })
    const call = h.calls.find((c) => c.method === 'put' && c.url === '/users/me/preferences')
    expect(call).toBeDefined()
    expect(call?.data).toMatchObject({ prefs: { email_updates: false, analytics_opt_out: true } })
  })
})
