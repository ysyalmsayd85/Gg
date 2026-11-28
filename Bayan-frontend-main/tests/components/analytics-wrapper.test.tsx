import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AnalyticsWrapper } from '@/components/analytics-wrapper'

const mocks = vi.hoisted(() => ({
  useDevAnalytics: vi.fn(),
}))

vi.mock('@/lib/hooks/use-dev-analytics', () => ({
  useDevAnalytics: () => mocks.useDevAnalytics(),
}))

vi.mock('@vercel/analytics/next', () => ({
  Analytics: () => <div data-testid="vercel-analytics" />,
}))

beforeEach(() => {
  mocks.useDevAnalytics.mockReset()
})

describe('AnalyticsWrapper', () => {
  it('bakes in analytics for non-dev environments', () => {
    mocks.useDevAnalytics.mockReturnValue({ optedIn: false, isDev: false })
    render(<AnalyticsWrapper />)
    expect(screen.getByTestId('vercel-analytics')).toBeInTheDocument()
  })

  it('renders analytics when opted in during dev', () => {
    mocks.useDevAnalytics.mockReturnValue({ optedIn: true, isDev: true })
    render(<AnalyticsWrapper />)
    expect(screen.getByTestId('vercel-analytics')).toBeInTheDocument()
  })

  it('renders nothing in dev while the user has not opted in', () => {
    mocks.useDevAnalytics.mockReturnValue({ optedIn: false, isDev: true })
    const { container } = render(<AnalyticsWrapper />)
    expect(container.innerHTML).toBe('')
  })
})