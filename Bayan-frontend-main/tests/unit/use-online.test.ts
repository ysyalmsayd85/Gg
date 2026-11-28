import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { act, renderHook } from '@testing-library/react'

// S8: useOnline connectivity hook. We flip navigator.onLine and dispatch real
// window online/offline events (jsdom supports window.addEventListener).
let onlineState = true

beforeEach(() => {
  onlineState = true
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => onlineState })
})
afterEach(() => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => true })
})

function fire(type: 'online' | 'offline') {
  onlineState = type === 'online'
  act(() => {
    window.dispatchEvent(new Event(type))
  })
}

import { useOnline } from '@/lib/hooks/use-online'

describe('useOnline', () => {
  it('reports online by default', () => {
    const { result } = renderHook(() => useOnline())
    expect(result.current).toBe(true)
  })

  it('updates to offline when the browser disconnects', () => {
    const { result } = renderHook(() => useOnline())
    fire('offline')
    expect(result.current).toBe(false)
  })

  it('updates back to online when reconnected', () => {
    const { result } = renderHook(() => useOnline())
    fire('offline')
    expect(result.current).toBe(false)
    fire('online')
    expect(result.current).toBe(true)
  })
})
