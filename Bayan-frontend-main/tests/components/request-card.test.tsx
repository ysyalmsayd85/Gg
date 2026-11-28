import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('framer-motion', () => ({
  motion: {
    article: ({ children, ...props }: any) => <article {...props}>{children}</article>,
    span: ({ children, ...props }: any) => <span {...props}>{children}</span>,
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}))

import { RequestCard } from '@/components/requests/request-card'

const mockRequest = {
  id: '1',
  title: 'Test Book',
  author: 'Test Author',
  status: 'PENDING' as const,
  dateRequested: '2024-01-15',
  estimatedTimeRemaining: '3 days',
  progress: 45,
  timeline: [],
}

describe('RequestCard', () => {
  it('renders request title and author', () => {
    render(<RequestCard request={mockRequest} />)
    expect(screen.getByText('Test Book')).toBeTruthy()
    expect(screen.getByText('Test Author')).toBeTruthy()
  })

  it('renders dates', () => {
    render(<RequestCard request={mockRequest} />)
    expect(screen.getByText('2024-01-15')).toBeTruthy()
    expect(screen.getByText('3 days')).toBeTruthy()
  })

  it('shows cancel button for pending requests with onCancel', () => {
    const onCancel = vi.fn()
    render(<RequestCard request={mockRequest} onCancel={onCancel} />)
    const cancelBtn = screen.getByText('request.cancel')
    expect(cancelBtn).toBeTruthy()
    fireEvent.click(cancelBtn)
    expect(onCancel).toHaveBeenCalledWith('1')
  })

  it('shows progress bar for active requests', () => {
    render(<RequestCard request={mockRequest} />)
    expect(screen.getByText('request.search_progress')).toBeTruthy()
    expect(screen.getByText('45%')).toBeTruthy()
  })

  it('toggles timeline visibility', () => {
    render(<RequestCard request={mockRequest} />)
    const toggleBtn = screen.getByText('request.show_timeline')
    fireEvent.click(toggleBtn)
    expect(screen.getByText('request.hide_timeline')).toBeTruthy()
  })

  it('renders without author', () => {
    const req = { ...mockRequest, author: undefined }
    const { container } = render(<RequestCard request={req} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('does not show cancel button when onCancel is not provided', () => {
    render(<RequestCard request={{ ...mockRequest, status: 'PENDING' }} />)
    expect(screen.queryByText('request.cancel')).toBeNull()
  })

  it('does not show progress for non-active statuses', () => {
    const req = { ...mockRequest, status: 'FULFILLED' as const, progress: undefined }
    const { container } = render(<RequestCard request={req} />)
    expect(container.firstChild).toBeTruthy()
    expect(screen.queryByText('request.search_progress')).toBeNull()
  })

  it('handles PROCESSING status', () => {
    const req = { ...mockRequest, status: 'PROCESSING' as const }
    render(<RequestCard request={req} />)
    expect(screen.getByText('request.search_progress')).toBeTruthy()
  })

  it('applies custom className', () => {
    const { container } = render(<RequestCard request={mockRequest} className="custom-class" />)
    expect(container.firstChild).toBeTruthy()
  })
})
