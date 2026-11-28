import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { Skeleton } from '@/components/ui/skeleton'

describe('Skeleton', () => {
  it('renders text variant', () => {
    const { container } = render(<Skeleton variant="text" />)
    const el = container.firstChild as HTMLElement
    expect(el.className).toContain('h-4')
    expect(el.className).toContain('w-full')
  })

  it('renders image variant', () => {
    const { container } = render(<Skeleton variant="image" />)
    const el = container.firstChild as HTMLElement
    expect(el.className).toContain('aspect-video')
    expect(el.className).toContain('w-full')
  })

  it('renders circle variant', () => {
    const { container } = render(<Skeleton variant="circle" />)
    const el = container.firstChild as HTMLElement
    expect(el.className).toContain('size-12')
    expect(el.className).toContain('rounded-full')
  })

  it('applies custom className', () => {
    const { container } = render(<Skeleton className="extra-class" />)
    expect(container.firstChild).toHaveClass('extra-class')
  })
})
