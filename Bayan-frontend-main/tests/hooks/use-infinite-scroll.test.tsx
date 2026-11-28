import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useInfiniteScroll } from '@/lib/hooks/use-infinite-scroll'

type ObserverCallback = (entries: Array<{ isIntersecting: boolean }>) => void

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = []
  callback: ObserverCallback
  element: Element | null = null
  disconnected = false

  constructor(callback: ObserverCallback) {
    this.callback = callback
    MockIntersectionObserver.instances.push(this)
  }
  observe(element: Element) {
    this.element = element
  }
  disconnect() {
    this.disconnected = true
  }
  unobserve() {}
  takeRecords() {
    return []
  }
}

function TestComponent({
  onIntersect,
  enabled = true,
}: {
  onIntersect: () => void
  enabled?: boolean
}) {
  const sentinelRef = useInfiniteScroll<HTMLDivElement>(onIntersect, { enabled })
  return <div ref={sentinelRef} data-testid="sentinel" />
}

describe('useInfiniteScroll', () => {
  beforeEach(() => {
    MockIntersectionObserver.instances = []
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver as unknown as typeof IntersectionObserver)
  })

  it('observes the sentinel element when enabled', () => {
    render(<TestComponent onIntersect={() => {}} />)
    const sentinel = screen.getByTestId('sentinel')
    expect(MockIntersectionObserver.instances).toHaveLength(1)
    expect(MockIntersectionObserver.instances[0].element).toBe(sentinel)
  })

  it('fires the callback only when the sentinel intersects', () => {
    const onIntersect = vi.fn()
    render(<TestComponent onIntersect={onIntersect} />)

    const observer = MockIntersectionObserver.instances[0]
    observer.callback([{ isIntersecting: true }])
    expect(onIntersect).toHaveBeenCalledTimes(1)

    observer.callback([{ isIntersecting: false }])
    expect(onIntersect).toHaveBeenCalledTimes(1)
  })

  it('does not create an observer when disabled', () => {
    render(<TestComponent onIntersect={() => {}} enabled={false} />)
    expect(MockIntersectionObserver.instances).toHaveLength(0)
  })

  it('disconnects on unmount', () => {
    const { unmount } = render(<TestComponent onIntersect={() => {}} />)
    expect(MockIntersectionObserver.instances).toHaveLength(1)
    unmount()
    expect(MockIntersectionObserver.instances[0].disconnected).toBe(true)
  })

  it('invokes the latest callback across re-renders', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = render(
      <TestComponent onIntersect={first} />,
    )
    rerender(<TestComponent onIntersect={second} />)

    MockIntersectionObserver.instances[0].callback([{ isIntersecting: true }])
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })
})
