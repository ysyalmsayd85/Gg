import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AuthLayout, AuthBrand } from '@/components/bayan/auth/auth-layout'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) =>
      ({ 'common.app_name': 'Bayan', 'auth.default_subtitle': 'Welcome' })[key] || key,
    language: 'en',
    direction: 'ltr',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

describe('AuthLayout', () => {
  it('renders children', () => {
    render(<AuthLayout><p>Login form</p></AuthLayout>)
    expect(screen.getByText('Login form')).toBeInTheDocument()
  })

  it('renders topSlot when provided', () => {
    render(<AuthLayout topSlot={<span data-testid="top">Lang</span>}><p>Content</p></AuthLayout>)
    expect(screen.getByTestId('top')).toBeInTheDocument()
  })
})

describe('AuthBrand', () => {
  it('renders app name', () => {
    render(<AuthBrand />)
    expect(screen.getByText('Bayan')).toBeInTheDocument()
  })

  it('renders default subtitle', () => {
    render(<AuthBrand />)
    expect(screen.getByText('Welcome')).toBeInTheDocument()
  })

  it('renders custom subtitle', () => {
    render(<AuthBrand subtitle="Custom subtitle" />)
    expect(screen.getByText('Custom subtitle')).toBeInTheDocument()
  })
})
