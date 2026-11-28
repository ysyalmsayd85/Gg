import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ThemeToggle } from '@/components/theme-toggle'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string) => ({
      'settings.switch_to_dark': 'التبديل إلى الوضع الداكن',
      'settings.switch_to_light': 'التبديل إلى الوضع الفاتح',
    })[key] || key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

// next-themes is mocked in tests/setup.ts — default returns theme='light'

describe('ThemeToggle', () => {
  it('renders a button', () => {
    render(<ThemeToggle />)
    expect(screen.getByRole('button')).toBeTruthy()
  })

  it('has aria-label for switching to dark mode when in light mode', () => {
    render(<ThemeToggle />)
    expect(screen.getByRole('button')).toHaveAttribute('aria-label', 'التبديل إلى الوضع الداكن')
  })
})
