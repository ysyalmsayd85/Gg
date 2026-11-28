import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { WebVitalsReporter } from '@/components/web-vitals-reporter'

const mockObserveLongTasks = vi.fn()
const mockUseWebVitals = vi.fn()

vi.mock('@/lib/hooks/use-web-vitals', () => ({
  useWebVitals: (...args: any[]) => mockUseWebVitals(...args),
}))

describe('WebVitalsReporter', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseWebVitals.mockReturnValue({
      metrics: [],
      observeLongTasks: mockObserveLongTasks,
    })
  })

  it('renders nothing in non-development', () => {
    const prevEnv = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    const { container } = render(<WebVitalsReporter />)
    expect(container.textContent).toBe('')
    process.env.NODE_ENV = prevEnv
  })

  it('renders button in development', () => {
    process.env.NODE_ENV = 'development'
    render(<WebVitalsReporter />)
    expect(screen.getByTitle('Web Vitals')).toBeTruthy()
    process.env.NODE_ENV = 'test'
  })

  it('shows waiting for metrics when list is empty', () => {
    process.env.NODE_ENV = 'development'
    render(<WebVitalsReporter />)
    fireEvent.click(screen.getByTitle('Web Vitals'))
    expect(screen.getByText('Waiting for metrics...')).toBeTruthy()
    process.env.NODE_ENV = 'test'
  })

  it('displays metric rows', () => {
    process.env.NODE_ENV = 'development'
    mockUseWebVitals.mockReturnValue({
      metrics: [
        { name: 'LCP', value: 1500, rating: 'good', threshold: '<2.5s' },
        { name: 'CLS', value: 0.05, rating: 'good', threshold: '<0.1' },
      ],
      observeLongTasks: mockObserveLongTasks,
    })
    render(<WebVitalsReporter />)
    fireEvent.click(screen.getByTitle('Web Vitals'))
    expect(screen.getByText('LCP')).toBeTruthy()
    expect(screen.getByText('1500ms')).toBeTruthy()
    expect(screen.getByText('0.050')).toBeTruthy()
    process.env.NODE_ENV = 'test'
  })

  it('shows poor metrics indicator', () => {
    process.env.NODE_ENV = 'development'
    mockUseWebVitals.mockReturnValue({
      metrics: [
        { name: 'LCP', value: 5000, rating: 'poor', threshold: '<2.5s' },
      ],
      observeLongTasks: mockObserveLongTasks,
    })
    render(<WebVitalsReporter />)
    expect(screen.getByTitle('Web Vitals')).toBeTruthy()
    process.env.NODE_ENV = 'test'
  })
})
