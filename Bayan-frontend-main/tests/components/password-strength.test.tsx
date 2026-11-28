import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PasswordStrength } from '@/components/bayan/auth/password-strength'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string) => ({
      'auth.password_strength_very_weak': 'ضعيفة جدًا',
      'auth.password_strength_weak': 'ضعيفة',
      'auth.password_strength_medium': 'متوسطة',
      'auth.password_strength_good': 'جيدة',
      'auth.password_strength_strong': 'قوية',
      'auth.password_strength_label': 'قوة كلمة المرور:',
    })[key] || key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

describe('PasswordStrength', () => {
  it('renders nothing for empty password', () => {
    const { container } = render(<PasswordStrength password="" />)
    expect(container.firstChild).toBeNull()
  })

  it('shows very weak for no-criteria password', () => {
    render(<PasswordStrength password="abc" />)
    expect(screen.getByText(/ضعيفة جدًا/)).toBeTruthy()
  })

  it('shows weak for length-only password', () => {
    render(<PasswordStrength password="abcdefgh" />)
    // length=8 => 1 point => ضعيفة
    expect(screen.getByText(/ضعيفة/)).toBeTruthy()
  })

  it('shows strong for complex password', () => {
    render(<PasswordStrength password="Abcd1234!@" />)
    // length>=8 + mixed case + digit + special => 4 points => قوية
    expect(screen.getByText(/قوية/)).toBeTruthy()
  })

  it('has aria-live polite', () => {
    const { container } = render(<PasswordStrength password="Hey12345" />)
    expect(container.firstChild).toHaveAttribute('aria-live', 'polite')
  })
})
