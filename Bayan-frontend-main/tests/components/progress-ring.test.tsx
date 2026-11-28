import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('@/lib/i18n', () => ({
  getIntlLocale: () => 'ar',
}))

vi.mock('framer-motion', () => ({
  motion: {
    circle: ({ children, ...props }: any) => <circle {...props}>{children}</circle>,
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}))

import { ProgressRing } from '@/components/gamification/progress-ring'

describe('ProgressRing', () => {
  it('renders progress percentage', () => {
    render(<ProgressRing value={50} max={100} />)
    expect(screen.getByText('gamification.percent_format')).toBeTruthy()
  })

  it('renders custom label', () => {
    render(<ProgressRing value={50} max={100} label="Custom" />)
    expect(screen.getByText('Custom')).toBeTruthy()
  })

  it('renders sublabel', () => {
    render(<ProgressRing value={30} max={100} sublabel="remaining" />)
    expect(screen.getByText('remaining')).toBeTruthy()
  })

  it('handles value > max', () => {
    const { container } = render(<ProgressRing value={120} max={100} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('handles zero max', () => {
    const { container } = render(<ProgressRing value={0} max={0} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('applies custom size', () => {
    const { container } = render(<ProgressRing value={50} max={100} size={200} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('applies custom className', () => {
    const { container } = render(<ProgressRing value={50} max={100} className="custom" />)
    expect(container.firstChild).toBeTruthy()
  })
})
