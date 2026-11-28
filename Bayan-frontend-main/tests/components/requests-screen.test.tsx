import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import type { BookRequest } from '@/lib/types/requests'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: any) => <>{children}</>,
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
    article: ({ children, ...props }: any) => <article {...props}>{children}</article>,
    span: ({ children, ...props }: any) => <span {...props}>{children}</span>,
  },
}))

import { RequestsScreen } from '@/components/requests/requests-screen'

function makeRequest(overrides: Partial<BookRequest>): BookRequest {
  return {
    id: '1',
    title: 'Test Book',
    dateRequested: '2024-01-15',
    timeline: [],
    ...overrides,
  }
}

describe('RequestsScreen', () => {
  it('shows QUEUED requests as active', () => {
    render(<RequestsScreen initialRequests={[makeRequest({ id: 'q', title: 'Queued Book', status: 'QUEUED' })]} />)
    expect(screen.getByText('request.active_requests')).toBeTruthy()
    expect(screen.getByText('Queued Book')).toBeTruthy()
    expect(screen.queryByText('request.past_requests')).toBeNull()
  })

  it('shows REJECTED requests as past', () => {
    render(<RequestsScreen initialRequests={[makeRequest({ id: 'r', title: 'Rejected Book', status: 'REJECTED' })]} />)
    expect(screen.getByText('request.past_requests')).toBeTruthy()
    expect(screen.getByText('Rejected Book')).toBeTruthy()
    expect(screen.queryByText('request.active_requests')).toBeNull()
  })

  it('groups PENDING/PROCESSING and FULFILLED/FAILED into active and past', () => {
    const active = [
      makeRequest({ id: 'p', title: 'Pending', status: 'PENDING' }),
      makeRequest({ id: 'pr', title: 'Processing', status: 'PROCESSING' }),
    ]
    const past = [
      makeRequest({ id: 'f', title: 'Fulfilled', status: 'FULFILLED' }),
      makeRequest({ id: 'x', title: 'Failed', status: 'FAILED' }),
    ]
    render(<RequestsScreen initialRequests={[...active, ...past]} />)
    expect(screen.getByText('Pending')).toBeTruthy()
    expect(screen.getByText('Processing')).toBeTruthy()
    expect(screen.getByText('Fulfilled')).toBeTruthy()
    expect(screen.getByText('Failed')).toBeTruthy()
  })

  it('surfaces the store error and triggers retry', () => {
    const onRetry = vi.fn()
    render(<RequestsScreen error="Failed to load requests" onRetry={onRetry} />)
    expect(screen.getByText('Failed to load requests')).toBeTruthy()
    fireEvent.click(screen.getByText('common.retry'))
    expect(onRetry).toHaveBeenCalled()
  })

  it('renders empty state when there are no requests and no error', () => {
    render(<RequestsScreen />)
    expect(screen.getByText('request.empty_title')).toBeTruthy()
  })
})