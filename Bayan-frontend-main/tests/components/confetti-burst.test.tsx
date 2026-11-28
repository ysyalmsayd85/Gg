import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { ConfettiBurst } from '@/components/gamification/confetti-burst'

describe('ConfettiBurst', () => {
  it('renders one piece per burst', () => {
    const { container } = render(<ConfettiBurst />)
    expect(container.querySelectorAll('span').length).toBe(26)
  })

  it('is decorative only — hidden from assistive tech and non-interactive', () => {
    const { container } = render(<ConfettiBurst />)
    const root = container.firstElementChild!
    expect(root).toHaveAttribute('aria-hidden', 'true')
    expect(root.className).toContain('pointer-events-none')
  })

  it('paints pieces from the shared brand palette', () => {
    const { container } = render(<ConfettiBurst />)
    const colors = new Set(
      Array.from(container.querySelectorAll('span')).map((s) => (s as HTMLElement).style.backgroundColor),
    )
    // primary / secondary / gold / flame / the one literal blue
    expect(colors.size).toBe(5)
    expect([...colors].some((c) => c.includes('60a5fa') || c === 'rgb(96, 165, 250)')).toBe(true)
  })

  it('alternates round and square pieces', () => {
    const { container } = render(<ConfettiBurst />)
    const radii = Array.from(container.querySelectorAll('span')).map(
      (s) => (s as HTMLElement).style.borderRadius,
    )
    expect(radii).toContain('9999px')
    expect(radii).toContain('2px')
  })
})
