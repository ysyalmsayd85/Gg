import { describe, it, expect, vi, afterEach } from 'vitest'

describe('loadDev', () => {
  const originalEnv = process.env.NODE_ENV

  afterEach(() => {
    process.env.NODE_ENV = originalEnv
    vi.resetModules()
  })

  it('returns null outside development', async () => {
    process.env.NODE_ENV = 'production'
    const { loadDev } = await import('@/lib/utils/load-dev')
    expect(loadDev('anything')).toBeNull()
  })

  it('returns null when the fixture module cannot be required', async () => {
    process.env.NODE_ENV = 'development'
    const { loadDev } = await import('@/lib/utils/load-dev')
    // No such fixture in the test environment — require throws → null.
    expect(loadDev('__nonexistent_fixture__')).toBeNull()
  })
})
