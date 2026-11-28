import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button } from '@/components/ui/button'

describe('Button', () => {
  it('renders children', () => {
    render(<Button>Click me</Button>)
    expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument()
  })

  it('renders with loading spinner and disables', () => {
    const { container } = render(<Button loading>Saving</Button>)
    expect(screen.getByRole('button')).toBeDisabled()
    expect(container.querySelector('.lucide-loader-circle')).toBeInTheDocument()
  })

  it('renders start icon', () => {
    render(<Button iconStart={<span data-testid="start-icon">+</span>}>Add</Button>)
    expect(screen.getByTestId('start-icon')).toBeInTheDocument()
  })

  it('renders end icon', () => {
    render(<Button iconEnd={<span data-testid="end-icon">→</span>}>Next</Button>)
    expect(screen.getByTestId('end-icon')).toBeInTheDocument()
  })

  it('disables when disabled prop is true', () => {
    render(<Button disabled>Disabled</Button>)
    expect(screen.getByRole('button')).toBeDisabled()
  })

  it('applies outline variant', () => {
    const { container } = render(<Button variant="outline">Outline</Button>)
    const btn = container.querySelector('button')
    expect(btn).toHaveClass('border-border')
    expect(btn).toHaveClass('bg-background')
  })

  it('differentiates primary and default variants', () => {
    const { container: p } = render(<Button variant="primary">P</Button>)
    const { container: d } = render(<Button>D</Button>)
    const primaryBtn = p.querySelector('button')!
    const defaultBtn = d.querySelector('button')!
    // Primary stays the solid brand action.
    expect(primaryBtn).toHaveClass('bg-primary')
    expect(defaultBtn).not.toHaveClass('bg-primary')
    // Default is the neutral tonal surface.
    expect(defaultBtn).toHaveClass('bg-muted')
    expect(primaryBtn).not.toHaveClass('bg-muted')
  })

  it('fires onClick when clicked', async () => {
    const user = userEvent.setup()
    let clicked = false
    render(<Button onClick={() => { clicked = true }}>Click</Button>)
    await user.click(screen.getByRole('button'))
    expect(clicked).toBe(true)
  })

  it('does not fire onClick when disabled', async () => {
    const user = userEvent.setup()
    let clicked = false
    render(<Button disabled onClick={() => { clicked = true }}>Click</Button>)
    await user.click(screen.getByRole('button'))
    expect(clicked).toBe(false)
  })
})
