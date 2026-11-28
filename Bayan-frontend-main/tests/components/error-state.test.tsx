import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    span: ({ children, ...props }: any) => <span {...props}>{children}</span>,
  },
}))

vi.mock('@/lib/motion', () => ({
  fadeUp: {},
  spring: {},
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

import { ErrorState } from '@/components/ui/error-state'

describe('ErrorState', () => {
  it('renders with custom title and message', () => {
    render(<ErrorState title="Error!" message="Something broke" />)
    expect(screen.getByText('Error!')).toBeTruthy()
    expect(screen.getByText('Something broke')).toBeTruthy()
  })

  it('renders retry button with correct label', () => {
    const onRetry = vi.fn()
    render(<ErrorState onRetry={onRetry} />)
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('does not show retry button without onRetry', () => {
    render(<ErrorState />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('renders custom icon', () => {
    render(<ErrorState icon={<span data-testid="custom-icon">!</span>} />)
    expect(screen.getByTestId('custom-icon')).toBeInTheDocument()
  })

  it('renders custom retry label', () => {
    render(<ErrorState retryLabel="Try again" onRetry={() => {}} />)
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})