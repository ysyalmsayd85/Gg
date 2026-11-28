import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { ThemeProvider } from '@/components/theme-provider'

describe('ThemeProvider', () => {
  it('renders children', () => {
    const { container } = render(
      <ThemeProvider>
        <p>Hello</p>
      </ThemeProvider>,
    )
    expect(container.textContent).toBe('Hello')
  })
})
