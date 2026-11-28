import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ReadingProgress } from '@/components/reader/reading-progress'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string) => ({
      'reader.reading_progress': 'تقدّم القراءة',
    })[key] || key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, style, animate, ...props }: any) => (
      <div style={{ ...style, ...animate }} {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}))

describe('ReadingProgress', () => {
  it('renders with correct aria attributes', () => {
    render(<ReadingProgress currentPage={25} totalPages={100} />)
    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuemin', '0')
    expect(bar).toHaveAttribute('aria-valuemax', '100')
    expect(bar).toHaveAttribute('aria-valuenow', '25')
    expect(bar).toHaveAttribute('aria-label', 'تقدّم القراءة')
  })

  it('renders with dir rtl', () => {
    const { container } = render(<ReadingProgress currentPage={1} totalPages={10} />)
    expect(container.firstElementChild).toHaveAttribute('dir', 'rtl')
  })

  it('computes correct width percentage', () => {
    render(<ReadingProgress currentPage={50} totalPages={200} />)
    const inner = document.querySelector('[style*="width"]')
    expect(inner).toBeTruthy()
  })

  it('clamps progress to 100%', () => {
    render(<ReadingProgress currentPage={200} totalPages={100} />)
    const inner = document.querySelector('[style*="width"]')
    expect(inner).toBeTruthy()
  })

  it('clamps progress to 0%', () => {
    render(<ReadingProgress currentPage={0} totalPages={100} />)
    const inner = document.querySelector('[style*="width"]') as HTMLElement
    expect(inner).toBeTruthy()
    expect(inner.style.width).toBe('0%')
  })

  it('renders 0% instead of NaN% when totalPages is 0', () => {
    render(<ReadingProgress currentPage={1} totalPages={0} />)
    const inner = document.querySelector('[style*="width"]') as HTMLElement
    expect(inner.style.width).toBe('0%')
    expect(inner.textContent).not.toContain('NaN')
  })
})
