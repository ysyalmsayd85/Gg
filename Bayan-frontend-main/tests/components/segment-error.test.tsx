import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    span: ({ children, ...props }: any) => <span {...props}>{children}</span>,
  },
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, language: 'ar', direction: 'rtl', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, className }: any) => <button onClick={onClick} className={className}>{children}</button>,
}))

import SegmentError from '@/components/segment-error'

describe('SegmentError', () => {
  it('renders error message', () => {
    const error = new Error('Test error')
    const reset = vi.fn()
    render(<SegmentError error={error} reset={reset} />)
    expect(screen.getByText('Test error')).toBeTruthy()
  })

  it('calls reset on button click', () => {
    const error = new Error('Test error')
    const reset = vi.fn()
    render(<SegmentError error={error} reset={reset} />)
    fireEvent.click(screen.getByText('error.try_again'))
    expect(reset).toHaveBeenCalled()
  })

  it('renders error digest when present', () => {
    const error = new Error('Test error')
    error.digest = 'abc123'
    const reset = vi.fn()
    render(<SegmentError error={error} reset={reset} />)
    expect(screen.getByText(/abc123/)).toBeTruthy()
  })

  it('shows default message when none provided', () => {
    const error = new Error()
    const reset = vi.fn()
    render(<SegmentError error={error} reset={reset} />)
    expect(screen.getByText('error.description')).toBeTruthy()
  })

  it('logs error to console', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const error = new Error('Test error')
    const reset = vi.fn()
    render(<SegmentError error={error} reset={reset} />)
    expect(spy).toHaveBeenCalledWith('Segment error:', error)
    spy.mockRestore()
  })
})
