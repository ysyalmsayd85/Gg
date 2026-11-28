import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

import { AccessibilitySection } from '@/components/profile/settings/accessibility-section'

describe('ReducedMotionToggle persistence (T3.1)', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-reduced-motion')
  })

  it('persists the preference and applies the data attribute', () => {
    render(<AccessibilitySection showToast={vi.fn()} />)
    fireEvent.click(screen.getByText('accessibility.disabled'))
    expect(document.documentElement.getAttribute('data-reduced-motion')).toBe('true')
    expect(localStorage.getItem('bayan_reduced_motion')).toBe('1')

    fireEvent.click(screen.getByText('accessibility.enabled'))
    expect(document.documentElement.hasAttribute('data-reduced-motion')).toBe(false)
    expect(localStorage.getItem('bayan_reduced_motion')).toBe('0')
  })
})
