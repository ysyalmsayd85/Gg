import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { OtpInput } from '@/components/bayan/auth/otp-input'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (k: string, params?: Record<string, unknown>) =>
      params ? `${k}:${JSON.stringify(params)}` : k,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

/** Renders the controlled component and keeps local state in sync. */
function Harness({ initial = '', length = 6, error, disabled }: {
  initial?: string
  length?: number
  error?: boolean
  disabled?: boolean
}) {
  const [value, setValue] = useState(initial)
  return <OtpInput length={length} value={value} onChange={setValue} error={error} disabled={disabled} />
}

const cells = () => screen.getAllByRole('textbox') as HTMLInputElement[]

describe('OtpInput', () => {
  it('renders `length` digit cells (default 6)', () => {
    render(<OtpInput value="" onChange={vi.fn()} />)
    expect(cells()).toHaveLength(6)
  })

  it('honours a custom length', () => {
    render(<OtpInput length={4} value="" onChange={vi.fn()} />)
    expect(cells()).toHaveLength(4)
  })

  it('gives every cell a per-index aria-label built from auth.otp_digit', () => {
    render(<OtpInput value="" onChange={vi.fn()} />)
    expect(cells()[0]).toHaveAttribute('aria-label', 'auth.otp_digit:{"number":1}')
    expect(cells()[5]).toHaveAttribute('aria-label', 'auth.otp_digit:{"number":6}')
  })

  it('forces LTR so digits fill left-to-right even in an RTL locale', () => {
    const { container } = render(<OtpInput value="" onChange={vi.fn()} />)
    expect(container.firstElementChild).toHaveAttribute('dir', 'ltr')
  })

  it('marks cells numeric-only for mobile keyboards + one-time-code autofill', () => {
    render(<OtpInput value="" onChange={vi.fn()} />)
    for (const cell of cells()) {
      expect(cell).toHaveAttribute('inputmode', 'numeric')
      expect(cell).toHaveAttribute('autocomplete', 'one-time-code')
      expect(cell).toHaveAttribute('maxlength', '1')
    }
  })

  it('writes a digit into the addressed cell and advances focus', () => {
    render(<Harness />)
    fireEvent.change(cells()[0], { target: { value: '7' } })
    expect(cells()[0]).toHaveValue('7')
    expect(document.activeElement).toBe(cells()[1])
  })

  it('ignores non-digit input', () => {
    const onChange = vi.fn()
    render(<OtpInput value="123" onChange={onChange} />)
    fireEvent.change(cells()[0], { target: { value: 'a' } })
    expect(onChange).not.toHaveBeenCalled()
    expect(cells()[0]).toHaveValue('1')
  })

  it('keeps only the last typed character of a cell', () => {
    render(<Harness />)
    fireEvent.change(cells()[0], { target: { value: '12' } })
    expect(cells()[0]).toHaveValue('2')
  })

  it('does not advance past the final cell', () => {
    render(<Harness initial="12345" />)
    cells()[5].focus()
    fireEvent.change(cells()[5], { target: { value: '6' } })
    expect(cells()[5]).toHaveValue('6')
    expect(document.activeElement).toBe(cells()[5])
  })

  it('Backspace on a filled cell clears it and never leaves a digit in the wrong box', () => {
    render(<Harness initial="123" />)
    cells()[1].focus()
    fireEvent.keyDown(cells()[1], { key: 'Backspace' })
    // Regression (D13): the old sparse-array splice turned "123" into "13" in
    // cells 1-2 — the trailing 3 jumped one box left. Clearing now truncates.
    expect(cells()[0]).toHaveValue('1')
    expect(cells()[1]).toHaveValue('')
    expect(cells().map((c) => c.value).join('')).not.toContain('3')
  })

  it('Backspace at the tail clears exactly one digit (common case)', () => {
    render(<Harness initial="123" />)
    cells()[2].focus()
    fireEvent.keyDown(cells()[2], { key: 'Backspace' })
    expect(cells().map((c) => c.value).join('')).toBe('12')
  })

  it('typing into a cell past the end lands in the first empty cell, not an earlier one', () => {
    // Regression (D13): tapping box 5 of a 1-digit code used to write the
    // digit into box 2, displacing the ordering.
    render(<Harness initial="1" />)
    fireEvent.change(cells()[4], { target: { value: '5' } })
    expect(cells().map((c) => c.value).join('')).toBe('15')
    expect(cells()[4]).toHaveValue('')
  })

  it('typing over an already-filled cell replaces it in place', () => {
    render(<Harness initial="123456" />)
    fireEvent.change(cells()[2], { target: { value: '9' } })
    expect(cells().map((c) => c.value).join('')).toBe('129456')
  })

  it('Backspace on an empty cell steps back and clears the previous cell', () => {
    render(<Harness initial="12" />)
    cells()[2].focus()
    fireEvent.keyDown(cells()[2], { key: 'Backspace' })
    expect(cells()[0]).toHaveValue('1')
    expect(cells()[1]).toHaveValue('')
    expect(document.activeElement).toBe(cells()[1])
  })

  it('Backspace on the first cell is a no-op (no wrap-around)', () => {
    render(<Harness initial="1" />)
    cells()[0].focus()
    fireEvent.keyDown(cells()[0], { key: 'Backspace' })
    expect(cells()[0]).toHaveValue('')
    expect(document.activeElement).toBe(cells()[0])
  })

  it('ArrowRight moves to the previous cell (mirrored for RTL)', () => {
    render(<Harness initial="123456" />)
    cells()[3].focus()
    fireEvent.keyDown(cells()[3], { key: 'ArrowRight' })
    expect(document.activeElement).toBe(cells()[2])
  })

  it('ArrowLeft moves to the next cell (mirrored for RTL)', () => {
    render(<Harness initial="123456" />)
    cells()[3].focus()
    fireEvent.keyDown(cells()[3], { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(cells()[4])
  })

  it('arrow keys do not wrap at the edges', () => {
    render(<Harness initial="123456" />)
    cells()[0].focus()
    fireEvent.keyDown(cells()[0], { key: 'ArrowRight' })
    expect(document.activeElement).toBe(cells()[0])
    cells()[5].focus()
    fireEvent.keyDown(cells()[5], { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(cells()[5])
  })

  it('spreads a pasted code across the cells', () => {
    render(<Harness />)
    fireEvent.paste(cells()[0], {
      clipboardData: { getData: () => '987654' },
    })
    expect(cells().map((c) => c.value).join('')).toBe('987654')
  })

  it('strips non-digits out of a pasted code', () => {
    render(<Harness />)
    fireEvent.paste(cells()[0], {
      clipboardData: { getData: () => '98-76 54' },
    })
    expect(cells().map((c) => c.value).join('')).toBe('987654')
  })

  it('truncates an over-long paste to `length`', () => {
    render(<Harness length={4} />)
    fireEvent.paste(cells()[0], {
      clipboardData: { getData: () => '1234567890' },
    })
    expect(cells().map((c) => c.value).join('')).toBe('1234')
  })

  it('ignores a paste with no digits', () => {
    const onChange = vi.fn()
    render(<OtpInput value="123" onChange={onChange} />)
    fireEvent.paste(cells()[0], { clipboardData: { getData: () => 'abc' } })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('applies the destructive border when error is set', () => {
    render(<OtpInput value="" onChange={vi.fn()} error />)
    expect(cells()[0].className).toContain('border-destructive')
  })

  it('applies the normal border otherwise', () => {
    render(<OtpInput value="" onChange={vi.fn()} />)
    expect(cells()[0].className).toContain('border-input')
  })

  it('disables every cell when disabled', () => {
    render(<OtpInput value="123" onChange={vi.fn()} disabled />)
    for (const cell of cells()) expect(cell).toBeDisabled()
  })
})
