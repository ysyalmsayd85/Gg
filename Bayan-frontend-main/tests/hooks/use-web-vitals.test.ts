import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

let reportCallback: ((metric: { name: string; value: number }) => void) | null = null

vi.mock('next/web-vitals', () => ({
  useReportWebVitals: vi.fn((cb: (metric: { name: string; value: number }) => void) => {
    reportCallback = cb
  }),
}))

import { useWebVitals } from '@/lib/hooks/use-web-vitals'

function report(name: string, value: number) {
  act(() => { reportCallback?.({ name, value }) })
}

describe('getRating (internal)', () => {
  beforeEach(() => {
    reportCallback = null
    vi.stubGlobal('console', { warn: vi.fn(), info: vi.fn(), log: vi.fn(), error: vi.fn() })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns good for LCP within budget', () => {
    const { result } = renderHook(() => useWebVitals())
    report('LCP', 2000)
    const metric = result.current.metrics.find((m) => m.name === 'LCP')
    expect(metric?.rating).toBe('good')
    expect(metric?.threshold).toBe('< 2500ms')
  })

  it('returns needs-improvement for threshold between good and poor', () => {
    const { result } = renderHook(() => useWebVitals())
    report('LCP', 3000)
    const metric = result.current.metrics.find((m) => m.name === 'LCP')
    expect(metric?.rating).toBe('needs-improvement')
    expect(metric?.threshold).toBe('< 4000ms')
  })

  it('returns poor for threshold exceeding poor', () => {
    const { result } = renderHook(() => useWebVitals())
    report('LCP', 5000)
    const metric = result.current.metrics.find((m) => m.name === 'LCP')
    expect(metric?.rating).toBe('poor')
    expect(metric?.threshold).toBe('>= 4000ms')
  })

  it('returns good for unknown metric name', () => {
    const { result } = renderHook(() => useWebVitals())
    report('UNKNOWN', 9999)
    const metric = result.current.metrics.find((m) => m.name === 'UNKNOWN')
    expect(metric?.rating).toBe('good')
    expect(metric?.threshold).toBe('-')
  })

  it('rounds CLS value to 3 decimal places', () => {
    const { result } = renderHook(() => useWebVitals())
    report('CLS', 0.12345)
    const metric = result.current.metrics.find((m) => m.name === 'CLS')
    expect(metric?.value).toBe(0.123)
  })
})

describe('useWebVitals', () => {
  beforeEach(() => {
    reportCallback = null
    vi.stubGlobal('console', { warn: vi.fn(), info: vi.fn(), log: vi.fn(), error: vi.fn() })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('starts with TBT metric and zero counters', () => {
    const { result } = renderHook(() => useWebVitals())
    expect(result.current.tbt).toBe(0)
    expect(result.current.longTasks).toBe(0)
    expect(result.current.metrics).toHaveLength(1)
    expect(result.current.metrics[0].name).toBe('TBT')
  })

  it('logs warning for poor metric', () => {
    renderHook(() => useWebVitals())
    report('LCP', 5000)
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('POOR'))
  })

  it('logs info for needs-improvement metric', () => {
    renderHook(() => useWebVitals())
    report('LCP', 3000)
    expect(console.info).toHaveBeenCalledWith(expect.stringContaining('needs improvement'))
  })

  it('updates existing metric entry on duplicate name', () => {
    const { result } = renderHook(() => useWebVitals())
    report('LCP', 2000)
    expect(result.current.metrics.find((m) => m.name === 'LCP')?.value).toBe(2000)
    report('LCP', 2500)
    expect(result.current.metrics.find((m) => m.name === 'LCP')?.value).toBe(2500)
  })

  it('assigns TBT good rating when tbt <= 200', () => {
    const { result } = renderHook(() => useWebVitals())
    const tbtMetric = result.current.metrics.find((m) => m.name === 'TBT')
    expect(tbtMetric?.rating).toBe('good')
  })

  it('appends metrics in order with TBT last', () => {
    const { result } = renderHook(() => useWebVitals())
    report('LCP', 2000)
    const names = result.current.metrics.map((m) => m.name)
    expect(names[names.length - 1]).toBe('TBT')
    expect(names).toContain('LCP')
  })
})
