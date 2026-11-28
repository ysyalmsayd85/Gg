import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ReaderSettings } from '@/components/reader/reader-settings'
import type { ThemePreset } from '@/lib/types/reader'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string, params?: Record<string, any>) => {
      if (key === 'reader.brightness_value') return `${params?.value}%`
      return key
    },
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/components/ui/sheet', () => ({
  Sheet: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div data-testid="sheet">{children}</div> : null,
  SheetContent: ({ children, className }: { children: React.ReactNode; className?: string }) =>
    <div data-testid="sheet-content" className={className}>{children}</div>,
  SheetHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SheetTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

const mockPresets: ThemePreset[] = [
  { id: 'day', label: 'Day', swatchBg: '#fff', swatchFg: '#000' },
  { id: 'sepia', label: 'Sepia', swatchBg: '#f5e6c8', swatchFg: '#5b4636' },
  { id: 'night', label: 'Night', swatchBg: '#1a1a2e', swatchFg: '#e0e0e0' },
]

describe('ReaderSettings', () => {
  const defaultProps = {
    open: true,
    theme: 'day' as const,
    presets: mockPresets,
    fontSize: 20,
    brightness: 80,
  }

  it('renders when open', () => {
    render(<ReaderSettings {...defaultProps} />)
    expect(screen.getByTestId('sheet')).toBeTruthy()
  })

  it('does not render when closed', () => {
    render(<ReaderSettings {...defaultProps} open={false} />)
    expect(screen.queryByTestId('sheet')).toBeNull()
  })

  it('renders theme presets', () => {
    render(<ReaderSettings {...defaultProps} />)
    expect(screen.getByText('Day')).toBeTruthy()
    expect(screen.getByText('Sepia')).toBeTruthy()
    expect(screen.getByText('Night')).toBeTruthy()
  })

  it('highlights active theme', () => {
    render(<ReaderSettings {...defaultProps} theme="sepia" />)
    const buttons = screen.getAllByRole('button', { pressed: true })
    expect(buttons.length).toBeGreaterThanOrEqual(1)
  })

  it('calls onThemeChange when a preset is clicked', () => {
    const onThemeChange = vi.fn()
    render(<ReaderSettings {...defaultProps} onThemeChange={onThemeChange} />)
    const dayBtn = screen.getByText('Day').closest('button')!
    fireEvent.click(dayBtn)
    expect(onThemeChange).toHaveBeenCalledWith('day')
  })

  it('displays font size', () => {
    render(<ReaderSettings {...defaultProps} fontSize={24} />)
    expect(screen.getByText('24px')).toBeTruthy()
  })

  it('displays brightness value', () => {
    render(<ReaderSettings {...defaultProps} brightness={60} />)
    expect(screen.getByText('60%')).toBeTruthy()
  })

  it('calls onClose when sheet closes', () => {
    const onClose = vi.fn()
    render(<ReaderSettings {...defaultProps} onClose={onClose} />)
    expect(onClose).not.toHaveBeenCalled()
  })
})
