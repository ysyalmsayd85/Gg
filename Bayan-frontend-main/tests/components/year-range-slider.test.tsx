import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { YearRangeSlider } from '@/components/explore/year-range-slider'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string) => key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

function renderSlider(value: [number, number], min = 1900, max = 2026) {
  const onChange = vi.fn()
  render(<YearRangeSlider min={min} max={max} value={value} onChange={onChange} />)
  return { onChange }
}

const oldest = () => screen.getByLabelText('explore.oldest_year') as HTMLInputElement
const newest = () => screen.getByLabelText('explore.newest_year') as HTMLInputElement

describe('YearRangeSlider', () => {
  it('renders both bound values and the "to" separator', () => {
    renderSlider([1950, 2000])
    expect(screen.getByText('1950')).toBeInTheDocument()
    expect(screen.getByText('2000')).toBeInTheDocument()
    expect(screen.getByText('explore.to')).toBeInTheDocument()
  })

  it('exposes the two range inputs with accessible names and bounds', () => {
    renderSlider([1950, 2000], 1900, 2020)
    expect(oldest()).toHaveAttribute('min', '1900')
    expect(oldest()).toHaveAttribute('max', '2020')
    expect(oldest()).toHaveValue('1950')
    expect(newest()).toHaveValue('2000')
  })

  it('forwards a low-handle change', () => {
    const { onChange } = renderSlider([1950, 2000])
    fireEvent.change(oldest(), { target: { value: '1960' } })
    expect(onChange).toHaveBeenCalledWith([1960, 2000])
  })

  it('forwards a high-handle change', () => {
    const { onChange } = renderSlider([1950, 2000])
    fireEvent.change(newest(), { target: { value: '2010' } })
    expect(onChange).toHaveBeenCalledWith([1950, 2010])
  })

  it('clamps the low handle so it cannot cross above the high handle', () => {
    const { onChange } = renderSlider([1950, 2000])
    fireEvent.change(oldest(), { target: { value: '2015' } })
    // low is clamped up to `high` (2000), never beyond it.
    expect(onChange).toHaveBeenCalledWith([2000, 2000])
  })

  it('clamps the high handle so it cannot cross below the low handle', () => {
    const { onChange } = renderSlider([1950, 2000])
    fireEvent.change(newest(), { target: { value: '1940' } })
    expect(onChange).toHaveBeenCalledWith([1950, 1950])
  })

  it('allows the handles to meet at the same year', () => {
    const { onChange } = renderSlider([1950, 2000])
    fireEvent.change(oldest(), { target: { value: '2000' } })
    expect(onChange).toHaveBeenCalledWith([2000, 2000])
  })

  it('widens a narrow selection out to both bounds', () => {
    const { onChange } = renderSlider([2000, 2005])
    fireEvent.change(oldest(), { target: { value: '1900' } })
    expect(onChange).toHaveBeenCalledWith([1900, 2005])
    fireEvent.change(newest(), { target: { value: '2026' } })
    expect(onChange).toHaveBeenLastCalledWith([2000, 2026])
  })

  it('does not crash when min === max (zero-width range)', () => {
    const onChange = vi.fn()
    expect(() =>
      render(<YearRangeSlider min={2000} max={2000} value={[2000, 2000]} onChange={onChange} />),
    ).not.toThrow()
    // Both bound labels render the same year.
    expect(screen.getAllByText('2000')).toHaveLength(2)
    expect(oldest()).toHaveValue('2000')
  })

  it('sizes the active track proportionally to the selection', () => {
    const { container } = render(
      <YearRangeSlider min={2000} max={2010} value={[2002, 2006]} onChange={vi.fn()} />,
    )
    // low 2/10 → 20% inset, high 6/10 → 60% inset, so width is 40%.
    const track = container.querySelector('.bg-primary') as HTMLElement
    expect(track).toBeTruthy()
    expect(track.style.insetInlineStart).toBe('20%')
    expect(track.style.width).toBe('40%')
  })

  it('renders a full-width track when the whole range is selected', () => {
    const { container } = render(
      <YearRangeSlider min={2000} max={2010} value={[2000, 2010]} onChange={vi.fn()} />,
    )
    const track = container.querySelector('.bg-primary') as HTMLElement
    expect(track.style.insetInlineStart).toBe('0%')
    expect(track.style.width).toBe('100%')
  })

  it('renders a zero-width track when both handles are equal', () => {
    const { container } = render(
      <YearRangeSlider min={2000} max={2010} value={[2005, 2005]} onChange={vi.fn()} />,
    )
    const track = container.querySelector('.bg-primary') as HTMLElement
    expect(track.style.width).toBe('0%')
  })
})
