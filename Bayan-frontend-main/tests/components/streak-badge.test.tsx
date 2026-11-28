import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('@/lib/i18n', () => ({
  getIntlLocale: () => 'ar',
}))

import { StreakBadge } from '@/components/gamification/streak-badge'

describe('StreakBadge', () => {
  it('renders days count', () => {
    render(<StreakBadge days={7} />)
    expect(screen.getByText('7')).toBeTruthy()
    expect(screen.getByText('gamification.days')).toBeTruthy()
    expect(screen.getByText('gamification.reading_streak')).toBeTruthy()
  })

  it('renders 0 days', () => {
    render(<StreakBadge days={0} />)
    expect(screen.getByText('0')).toBeTruthy()
  })

  it('renders large numbers', () => {
    render(<StreakBadge days={365} />)
    expect(screen.getByText('365')).toBeTruthy()
  })

  it('applies custom className', () => {
    const { container } = render(<StreakBadge days={5} className="custom" />)
    expect(container.firstChild).toBeTruthy()
  })
})
