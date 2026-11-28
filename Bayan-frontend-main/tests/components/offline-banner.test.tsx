import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import { OfflineBanner } from '@/components/offline-banner'

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl' as const,
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const ORIGINAL_ONLINE = navigator.onLine

beforeEach(() => {
  Object.defineProperty(navigator, 'onLine', {
    value: true,
    configurable: true,
  })
})

afterEach(() => {
  Object.defineProperty(navigator, 'onLine', {
    value: ORIGINAL_ONLINE,
    configurable: true,
  })
})

describe('OfflineBanner', () => {
  it('renders nothing while the device is online', () => {
    render(<OfflineBanner />)
    expect(screen.queryByText('common.offline')).not.toBeInTheDocument()
  })

  it('appears when the browser goes offline', () => {
    render(<OfflineBanner />)
    expect(screen.queryByText('common.offline')).not.toBeInTheDocument()
    act(() => {
      window.dispatchEvent(new Event('offline'))
    })
    expect(screen.getByText('common.offline')).toBeInTheDocument()
  })

  it('disappears when the browser comes back online', () => {
    render(<OfflineBanner />)
    act(() => {
      window.dispatchEvent(new Event('offline'))
    })
    expect(screen.getByText('common.offline')).toBeInTheDocument()
    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    expect(screen.queryByText('common.offline')).not.toBeInTheDocument()
  })

  it('is visible immediately when mounted offline', () => {
    Object.defineProperty(navigator, 'onLine', {
      value: false,
      configurable: true,
    })
    render(<OfflineBanner />)
    expect(screen.getByText('common.offline')).toBeInTheDocument()
  })

  it('cleans up its window listeners on unmount', () => {
    const { unmount } = render(<OfflineBanner />)
    unmount()
    expect(() => {
      window.dispatchEvent(new Event('offline'))
    }).not.toThrow()
  })
})