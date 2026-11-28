vi.hoisted(() => {
  process.env.NODE_ENV = 'development'
})

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useDevAnalytics } from '@/lib/hooks/use-dev-analytics'

const STORAGE_KEY = 'bayan_dev_analytics'

describe('useDevAnalytics', () => {
  beforeEach(() => {
    vi.stubGlobal('console', { log: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() })
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns isDev=true and optedIn=false initially in development', () => {
    const { result } = renderHook(() => useDevAnalytics())
    expect(result.current.isDev).toBe(true)
    expect(result.current.optedIn).toBe(false)
    expect(result.current.eventCount).toBe(0)
    expect(result.current.pageViews).toBe(0)
  })

  it('loads optedIn from localStorage', () => {
    localStorage.setItem(STORAGE_KEY, 'true')
    const { result } = renderHook(() => useDevAnalytics())
    expect(result.current.optedIn).toBe(true)
  })

  it('increments pageViews on mount when optedIn', () => {
    localStorage.setItem(STORAGE_KEY, 'true')
    const { result } = renderHook(() => useDevAnalytics())
    expect(result.current.pageViews).toBe(1)
  })

  it('does not increment pageViews when not optedIn', () => {
    const { result } = renderHook(() => useDevAnalytics())
    expect(result.current.pageViews).toBe(0)
  })

  it('toggle flips optedIn and persists to localStorage', () => {
    const { result } = renderHook(() => useDevAnalytics())
    expect(result.current.optedIn).toBe(false)
    act(() => { result.current.toggle() })
    expect(result.current.optedIn).toBe(true)
    expect(localStorage.getItem(STORAGE_KEY)).toBe('true')
    act(() => { result.current.toggle() })
    expect(result.current.optedIn).toBe(false)
    expect(localStorage.getItem(STORAGE_KEY)).toBe('false')
  })

  it('toggle resets eventCount when opting in', () => {
    localStorage.setItem(STORAGE_KEY, 'true')
    const { result } = renderHook(() => useDevAnalytics())
    expect(result.current.optedIn).toBe(true)
    act(() => { result.current.toggle() })
    expect(result.current.optedIn).toBe(false)
    expect(result.current.eventCount).toBe(0)
  })

  it('track does nothing when not optedIn', () => {
    const { result } = renderHook(() => useDevAnalytics())
    act(() => { result.current.track('click', { x: 1 }) })
    expect(console.log).not.toHaveBeenCalled()
    expect(result.current.eventCount).toBe(0)
  })

  it('track logs and increments when optedIn', () => {
    localStorage.setItem(STORAGE_KEY, 'true')
    const { result } = renderHook(() => useDevAnalytics())
    act(() => { result.current.track('click', { x: 1 }) })
    expect(console.log).toHaveBeenCalledWith('[Analytics Debug]', expect.objectContaining({ event: 'click' }))
    expect(result.current.eventCount).toBe(1)
  })

  it('trackPageView does nothing when not optedIn', () => {
    const { result } = renderHook(() => useDevAnalytics())
    act(() => { result.current.trackPageView('/test') })
    expect(console.log).not.toHaveBeenCalled()
    expect(result.current.eventCount).toBe(0)
  })

  it('trackPageView logs and increments when optedIn', () => {
    localStorage.setItem(STORAGE_KEY, 'true')
    const { result } = renderHook(() => useDevAnalytics())
    act(() => { result.current.trackPageView('/test') })
    expect(console.log).toHaveBeenCalledWith('[Analytics Debug]', expect.objectContaining({ path: '/test' }))
    expect(result.current.eventCount).toBe(1)
    expect(result.current.pageViews).toBe(2)
  })

  it('tolerates localStorage errors', () => {
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => { throw new Error('fail') }),
      setItem: vi.fn(() => { throw new Error('fail') }),
      removeItem: vi.fn(),
      clear: vi.fn(),
    })
    const { result } = renderHook(() => useDevAnalytics())
    expect(result.current.optedIn).toBe(false)
    act(() => { result.current.toggle() })
    expect(result.current.optedIn).toBe(true)
  })

  it('only initializes once even if re-rendered', () => {
    const { result, rerender } = renderHook(() => useDevAnalytics())
    act(() => { result.current.toggle() })
    rerender()
    expect(result.current.optedIn).toBe(true)
  })
})
