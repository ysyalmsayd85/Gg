import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  getRefreshCounters,
  resetRefreshCounters,
  onRefreshStart,
  onRefreshEnd,
} from '@/lib/api/refresh-instrumentation'

describe('refresh-instrumentation', () => {
  beforeEach(() => {
    resetRefreshCounters()
    vi.stubGlobal('console', { debug: vi.fn(), log: vi.fn(), warn: vi.fn(), error: vi.fn() })
    vi.stubGlobal('process', { env: { NODE_ENV: 'development' } })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts with zero counters', () => {
    const c = getRefreshCounters()
    expect(c.total).toBe(0)
    expect(c.successes).toBe(0)
    expect(c.failures).toBe(0)
    expect(c.activeCount).toBe(0)
  })

  it('getRefreshCounters returns a copy', () => {
    const c1 = getRefreshCounters()
    const c2 = getRefreshCounters()
    expect(c1).not.toBe(c2)
  })

  it('resetRefreshCounters resets everything', () => {
    onRefreshStart('interceptor')
    resetRefreshCounters()
    const c = getRefreshCounters()
    expect(c.total).toBe(0)
    expect(c.activeCount).toBe(0)
  })

  it('onRefreshStart increments total and activeCount', () => {
    onRefreshStart('interceptor')
    const c = getRefreshCounters()
    expect(c.total).toBe(1)
    expect(c.activeCount).toBe(1)
  })

  it('onRefreshEnd decrements activeCount', () => {
    onRefreshStart('interceptor')
    onRefreshEnd('interceptor', 'success')
    const c = getRefreshCounters()
    expect(c.activeCount).toBe(0)
  })

  it('onRefreshEnd keeps activeCount at 0', () => {
    onRefreshEnd('interceptor', 'success')
    const c = getRefreshCounters()
    expect(c.activeCount).toBe(0)
  })

  it('onRefreshEnd with success increments successes', () => {
    onRefreshStart('interceptor')
    onRefreshEnd('interceptor', 'success')
    const c = getRefreshCounters()
    expect(c.successes).toBe(1)
    expect(c.failures).toBe(0)
  })

  it('onRefreshEnd with failure increments failures', () => {
    onRefreshStart('interceptor')
    onRefreshEnd('interceptor', 'failure')
    const c = getRefreshCounters()
    expect(c.failures).toBe(1)
    expect(c.successes).toBe(0)
  })

  it('logs debug messages on start', () => {
    onRefreshStart('interceptor')
    expect(console.debug).toHaveBeenCalledWith(
      expect.stringContaining('START'),
      expect.any(Object),
    )
  })

  it('logs end debug with duration on success', () => {
    onRefreshStart('interceptor')
    vi.mocked(console.debug).mockClear()
    onRefreshEnd('interceptor', 'success')
    expect(console.debug).toHaveBeenCalledWith(
      expect.stringContaining('END'),
      expect.any(Object),
    )
  })

  it('logs fail debug with duration on failure', () => {
    onRefreshStart('interceptor')
    vi.mocked(console.debug).mockClear()
    onRefreshEnd('interceptor', 'failure')
    expect(console.debug).toHaveBeenCalledWith(
      expect.stringContaining('FAIL'),
      expect.any(Object),
    )
  })


})
