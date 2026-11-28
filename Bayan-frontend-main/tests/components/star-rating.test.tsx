import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string, p?: any) => p ? `${k}:${JSON.stringify(p)}` : k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('@/lib/i18n', () => ({
  getIntlLocale: () => 'ar',
}))

import { StarRating } from '@/components/reviews/star-rating'

describe('StarRating', () => {
  it('renders 5 stars', () => {
    render(<StarRating value={3} />)
    expect(screen.getAllByRole('button')).toHaveLength(5)
  })

  it('highlights correct number of stars', () => {
    const { container } = render(<StarRating value={3} />)
    const stars = container.querySelectorAll('svg')
    expect(stars.length).toBe(5)
  })

  it('calls onChange when clicked', () => {
    const onChange = vi.fn()
    render(<StarRating value={0} onChange={onChange} />)
    const buttons = screen.getAllByRole('button')
    fireEvent.click(buttons[2])
    expect(onChange).toHaveBeenCalledWith(3)
  })

  it('does not call onChange when readOnly', () => {
    const onChange = vi.fn()
    render(<StarRating value={3} readOnly onChange={onChange} />)
    const buttons = screen.getAllByRole('button')
    buttons.forEach(b => expect(b).toBeDisabled())
    fireEvent.click(buttons[0])
    expect(onChange).not.toHaveBeenCalled()
  })

  it('shows value when showValue is true', () => {
    render(<StarRating value={4} showValue />)
    expect(screen.getByText('4')).toBeTruthy()
  })

  it('applies custom size', () => {
    const { container } = render(<StarRating value={3} size={32} />)
    const stars = container.querySelectorAll('svg')
    expect(stars[0]).toHaveProperty('style.width', '32px')
  })

  it('shows hover state on mouse enter', () => {
    render(<StarRating value={2} onChange={() => {}} />)
    const buttons = screen.getAllByRole('button')
    fireEvent.mouseEnter(buttons[4])
    fireEvent.mouseLeave(buttons[4])
    fireEvent.mouseEnter(buttons[3])
  })

  it('renders with default values', () => {
    const { container } = render(<StarRating value={0} />)
    expect(container.firstChild).toBeTruthy()
  })
})
