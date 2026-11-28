import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Toggle } from '@/components/ui/toggle'

describe('Toggle', () => {
  it('renders a switch with the checked state reflected in aria-checked', () => {
    render(<Toggle checked={false} onChange={() => {}} label="Dark mode" />)
    const sw = screen.getByRole('switch')
    expect(sw).toHaveAttribute('aria-checked', 'false')
    expect(sw).toHaveAccessibleName('Dark mode')
  })

  it('reflects the checked state when on', () => {
    render(<Toggle checked={true} onChange={() => {}} label="Dark mode" />)
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true')
  })

  it('calls onChange with the inverted value on click', () => {
    const onChange = vi.fn()
    render(<Toggle checked={false} onChange={onChange} label="Dark mode" />)
    fireEvent.click(screen.getByRole('switch'))
    expect(onChange).toHaveBeenCalledWith(true)

    fireEvent.click(screen.getByRole('switch'))
    expect(onChange).toHaveBeenCalledTimes(2)
  })
})