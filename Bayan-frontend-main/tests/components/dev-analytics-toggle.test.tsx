import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { DevAnalyticsToggle } from '@/components/dev-analytics-toggle'

const mockToggle = vi.fn()
const mockTrackPageView = vi.fn()
const mockUseDevAnalytics = vi.fn()

vi.mock('@/lib/hooks/use-dev-analytics', () => ({
  useDevAnalytics: () => mockUseDevAnalytics(),
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

beforeEach(() => {
  mockToggle.mockReset()
  mockTrackPageView.mockReset()
  mockUseDevAnalytics.mockReset()
  mockUseDevAnalytics.mockReturnValue({
    optedIn: false,
    eventCount: 0,
    pageViews: 0,
    isDev: true,
    toggle: mockToggle,
    trackPageView: mockTrackPageView,
  })
})

describe('DevAnalyticsToggle', () => {
  it('returns null when not in dev mode', () => {
    mockUseDevAnalytics.mockReturnValue({
      optedIn: false,
      eventCount: 0,
      pageViews: 0,
      isDev: false,
      toggle: mockToggle,
      trackPageView: mockTrackPageView,
    })
    const { container } = render(<DevAnalyticsToggle />)
    expect(container.innerHTML).toBe('')
  })

  it('renders button in dev mode', () => {
    render(<DevAnalyticsToggle />)
    expect(screen.getByTitle('Analytics Debug: OFF')).toBeInTheDocument()
  })

  it('shows opted-in state (green button, enabled status, event count)', () => {
    mockUseDevAnalytics.mockReturnValue({
      optedIn: true,
      eventCount: 5,
      pageViews: 10,
      isDev: true,
      toggle: mockToggle,
      trackPageView: mockTrackPageView,
    })
    render(<DevAnalyticsToggle />)
    fireEvent.click(screen.getByTitle('Analytics Debug: ON'))
    expect(screen.getByText(/📊 5/)).toBeInTheDocument()
    expect(screen.getByText('Enabled')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.getByText('10')).toBeInTheDocument()
  })

  it('shows opted-out state (muted button, disabled status)', () => {
    render(<DevAnalyticsToggle />)
    fireEvent.click(screen.getByTitle('Analytics Debug: OFF'))
    expect(screen.getByText('📊')).toBeInTheDocument()
    expect(screen.getByText('Disabled')).toBeInTheDocument()
  })

  it('clicking toggle opens panel', () => {
    render(<DevAnalyticsToggle />)
    expect(screen.queryByText('Analytics Debug')).not.toBeInTheDocument()
    fireEvent.click(screen.getByTitle('Analytics Debug: OFF'))
    expect(screen.getByText('Analytics Debug')).toBeInTheDocument()
  })

  it('clicking enable/disable button calls toggle', () => {
    render(<DevAnalyticsToggle />)
    fireEvent.click(screen.getByTitle('Analytics Debug: OFF'))
    fireEvent.click(screen.getByText('Enable'))
    expect(mockToggle).toHaveBeenCalled()
  })

  it('track page view when optedIn and pathname exists', () => {
    mockUseDevAnalytics.mockReturnValue({
      optedIn: true,
      eventCount: 0,
      pageViews: 0,
      isDev: true,
      toggle: mockToggle,
      trackPageView: mockTrackPageView,
    })
    render(<DevAnalyticsToggle />)
    expect(mockTrackPageView).toHaveBeenCalledWith('/')
  })
})
