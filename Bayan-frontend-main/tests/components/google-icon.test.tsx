import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { GoogleIcon } from '@/components/bayan/auth/google-icon'

describe('GoogleIcon', () => {
  it('renders an svg', () => {
    const { container } = render(<GoogleIcon />)
    expect(container.querySelector('svg')).toBeInTheDocument()
  })

  it('is aria-hidden', () => {
    const { container } = render(<GoogleIcon />)
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('applies custom className', () => {
    const { container } = render(<GoogleIcon className="size-6" />)
    expect(container.querySelector('svg')).toHaveClass('size-6')
  })
})
