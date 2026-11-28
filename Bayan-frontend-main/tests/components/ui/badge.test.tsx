import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Badge } from '@/components/ui/badge'

describe('Badge', () => {
  it('renders a span with the default variant classes', () => {
    render(<Badge>New</Badge>)
    const badge = screen.getByText('New')
    expect(badge.tagName).toBe('SPAN')
    expect(badge.className).toContain('bg-primary')
    expect(badge.className).toContain('text-primary-foreground')
  })

  it('applies the secondary variant', () => {
    render(<Badge variant="secondary">Info</Badge>)
    expect(screen.getByText('Info').className).toContain('bg-secondary')
  })

  it('applies the destructive variant', () => {
    render(<Badge variant="destructive">Off</Badge>)
    expect(screen.getByText('Off').className).toContain('text-destructive')
  })

  it('applies the outline variant', () => {
    render(<Badge variant="outline">Ring</Badge>)
    expect(screen.getByText('Ring').className).toContain('border-border')
  })

  it('merges custom className with the variant', () => {
    render(<Badge className="my-custom">X</Badge>)
    const badge = screen.getByText('X')
    expect(badge.className).toContain('my-custom')
    expect(badge.className).toContain('bg-primary')
  })
})