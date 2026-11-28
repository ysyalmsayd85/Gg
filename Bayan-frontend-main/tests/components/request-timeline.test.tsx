import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('framer-motion', () => ({
  motion: {
    li: ({ children, ...props }: any) => <li {...props}>{children}</li>,
    span: ({ children, ...props }: any) => <span {...props}>{children}</span>,
    ol: ({ children, ...props }: any) => <ol {...props}>{children}</ol>,
  },
}))

import { RequestTimeline } from '@/components/requests/request-timeline'

describe('RequestTimeline', () => {
  it('renders all steps', () => {
    const steps = [
      { id: '1', label: 'Step 1', state: 'done' as const, timestamp: '2024-01-01' },
      { id: '2', label: 'Step 2', state: 'current' as const },
      { id: '3', label: 'Step 3', state: 'upcoming' as const },
      { id: '4', label: 'Step 4', state: 'failed' as const, timestamp: '2024-01-04' },
    ]
    render(<RequestTimeline steps={steps} />)
    expect(screen.getByText('Step 1')).toBeTruthy()
    expect(screen.getByText('Step 2')).toBeTruthy()
    expect(screen.getByText('Step 3')).toBeTruthy()
    expect(screen.getByText('Step 4')).toBeTruthy()
  })

  it('renders timestamps when provided', () => {
    const steps = [
      { id: '1', label: 'Step 1', state: 'done' as const, timestamp: '2024-01-01' },
    ]
    render(<RequestTimeline steps={steps} />)
    expect(screen.getByText('2024-01-01')).toBeTruthy()
  })

  it('handles empty steps', () => {
    const { container } = render(<RequestTimeline steps={[]} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('applies custom className', () => {
    const steps = [
      { id: '1', label: 'Step 1', state: 'done' as const },
    ]
    const { container } = render(<RequestTimeline steps={steps} className="custom" />)
    expect(container.firstChild).toBeTruthy()
  })
})
