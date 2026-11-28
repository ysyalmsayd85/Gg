import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Toaster } from '@/components/ui/sonner'

vi.mock('sonner', () => ({
  Toaster: (props: any) => (
    <div data-testid="sonner-toaster" data-theme={props.theme} data-dir={props.dir} className={props.className} />
  ),
}))

vi.mock('@/lib/stores/language-store', () => ({
  useLanguageStore: (sel: (s: any) => any) => sel({
    direction: 'rtl',
    language: 'ar',
    setLanguage: vi.fn(),
  }),
}))

describe('Toaster (ui/sonner)', () => {
  it('renders the sonner toaster with the current theme and rtl direction', () => {
    render(<Toaster />)
    const el = screen.getByTestId('sonner-toaster')
    expect(el).toBeInTheDocument()
    expect(el.getAttribute('data-theme')).toBe('light')
    expect(el.getAttribute('data-dir')).toBe('rtl')
    expect(el.className).toContain('toaster')
  })

  it('lets an explicit dir override the store direction', () => {
    render(<Toaster dir="ltr" />)
    expect(screen.getByTestId('sonner-toaster').getAttribute('data-dir')).toBe('ltr')
  })
})