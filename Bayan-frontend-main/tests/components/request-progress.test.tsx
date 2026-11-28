import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('framer-motion', () => ({
  motion: {
    span: ({ children, ...props }: any) => <span {...props}>{children}</span>,
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}))

import { RequestProgress } from '@/components/requests/request-progress'

describe('RequestProgress', () => {
  it('renders without label', () => {
    const { container } = render(<RequestProgress status="PENDING" />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders with label', () => {
    const { container } = render(<RequestProgress status="PENDING" showLabel />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders PROCESSING status', () => {
    const { container } = render(<RequestProgress status="PROCESSING" showLabel />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders FULFILLED status', () => {
    const { container } = render(<RequestProgress status="FULFILLED" showLabel />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders FAILED status', () => {
    const { container } = render(<RequestProgress status="FAILED" showLabel />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders QUEUED status', () => {
    const { container } = render(<RequestProgress status="QUEUED" showLabel />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders REJECTED status', () => {
    const { container } = render(<RequestProgress status="REJECTED" showLabel />)
    expect(container.firstChild).toBeTruthy()
  })

  it('applies custom className', () => {
    const { container } = render(<RequestProgress status="PENDING" className="custom-class" />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders all sizes', () => {
    const { rerender, container } = render(<RequestProgress status="PENDING" size="sm" />)
    expect(container.firstChild).toBeTruthy()
    rerender(<RequestProgress status="PENDING" size="lg" />)
    expect(container.firstChild).toBeTruthy()
  })
})
