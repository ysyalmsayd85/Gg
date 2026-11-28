import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LanguagePicker } from '@/components/bayan/auth/language-picker'

const languages = [
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'العربية' },
  { code: 'fr', label: 'Français' },
]

describe('LanguagePicker', () => {
  it('renders current language', () => {
    render(<LanguagePicker languages={languages} value="en" onChange={vi.fn()} />)
    expect(screen.getByText('English')).toBeInTheDocument()
  })

  it('opens dropdown on click', async () => {
    const user = userEvent.setup()
    render(<LanguagePicker languages={languages} value="en" onChange={vi.fn()} />)
    await user.click(screen.getByRole('button'))
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('calls onChange when language selected', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<LanguagePicker languages={languages} value="en" onChange={onChange} />)
    await user.click(screen.getByRole('button'))
    await user.click(screen.getByText('Français'))
    expect(onChange).toHaveBeenCalledWith('fr')
  })

  it('shows check on selected language', async () => {
    const user = userEvent.setup()
    const { container } = render(<LanguagePicker languages={languages} value="ar" onChange={vi.fn()} />)
    await user.click(screen.getByRole('button'))
    const items = container.querySelectorAll('[role="option"]')
    expect(items[1]).toHaveAttribute('aria-selected', 'true')
  })
})
