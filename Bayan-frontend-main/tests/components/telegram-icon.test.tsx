import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { TelegramIcon } from '@/components/bayan/auth/telegram-icon'

describe('TelegramIcon', () => {
  it('renders an svg', () => {
    const { container } = render(<TelegramIcon />)
    expect(container.querySelector('svg')).toBeInTheDocument()
  })

  it('applies custom className', () => {
    const { container } = render(<TelegramIcon className="size-5" />)
    expect(container.querySelector('svg')).toHaveClass('size-5')
  })
})
