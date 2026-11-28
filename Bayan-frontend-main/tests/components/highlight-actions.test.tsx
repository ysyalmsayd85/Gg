import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { HighlightActionsPopover } from '@/components/reader/highlight-actions'
import { HIGHLIGHT_COLORS } from '@/lib/types/reader'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

describe('HighlightActionsPopover', () => {
  const position = { top: 40, left: 80 }

  it('renders a swatch per palette color when open', () => {
    render(<HighlightActionsPopover open={true} position={position} color="#f59e0b" />)
    for (const [i, color] of HIGHLIGHT_COLORS.entries()) {
      const swatch = screen.getByLabelText(`reader.highlight_color_${['amber', 'green', 'sky', 'violet', 'pink'][i]}`)
      expect(swatch.getAttribute('aria-pressed')).toBe(color === '#f59e0b' ? 'true' : 'false')
    }
  })

  it('does not render when closed', () => {
    render(<HighlightActionsPopover open={false} position={position} />)
    expect(screen.queryByLabelText('reader.delete_highlight')).toBeNull()
  })

  it('marks the active color as pressed', () => {
    render(<HighlightActionsPopover open={true} position={position} color="#22c55e" />)
    expect(screen.getByLabelText('reader.highlight_color_green').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByLabelText('reader.highlight_color_amber').getAttribute('aria-pressed')).toBe('false')
  })

  it('calls onRecolor with the chosen palette color', () => {
    const onRecolor = vi.fn()
    render(<HighlightActionsPopover open={true} position={position} onRecolor={onRecolor} />)
    fireEvent.click(screen.getByLabelText('reader.highlight_color_violet'))
    expect(onRecolor).toHaveBeenCalledOnce()
    expect(onRecolor).toHaveBeenCalledWith('#a78bfa')
  })

  it('calls onDelete when delete clicked', () => {
    const onDelete = vi.fn()
    render(<HighlightActionsPopover open={true} position={position} onDelete={onDelete} />)
    fireEvent.click(screen.getByLabelText('reader.delete_highlight'))
    expect(onDelete).toHaveBeenCalledOnce()
  })
})
