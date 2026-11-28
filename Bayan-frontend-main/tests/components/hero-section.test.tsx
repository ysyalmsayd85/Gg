import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HeroSection } from '@/components/explore/hero-section'

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
  },
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string, params?: Record<string, string | number>) => {
      const map: Record<string, string> = {
        'explore.digital_library': 'المكتبة الرقمية',
        'explore.greeting': `مرحباً ${params?.name ?? ''}`,
        'explore.dear_visitor': 'عزيزي الزائر',
        'explore.hero_description': 'اكتشف آلاف الكتب',
      }
      return map[key] ?? key
    },
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

describe('HeroSection', () => {
  it('renders greeting with userName', () => {
    render(<HeroSection userName="محمد" />)
    expect(screen.getByText('مرحباً محمد')).toBeInTheDocument()
  })

  it('falls back to dear_visitor when userName is not provided', () => {
    render(<HeroSection />)
    expect(screen.getByText('مرحباً عزيزي الزائر')).toBeInTheDocument()
  })

  it('renders digital library badge', () => {
    render(<HeroSection />)
    expect(screen.getByText('المكتبة الرقمية')).toBeInTheDocument()
  })

  it('renders hero description', () => {
    render(<HeroSection />)
    expect(screen.getByText('اكتشف آلاف الكتب')).toBeInTheDocument()
  })

  it('does not render a stats section (removed in T3.1 — no real data source)', () => {
    const { container } = render(<HeroSection />)
    expect(container.querySelector('dl')).not.toBeInTheDocument()
  })
})
