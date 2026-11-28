import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Input } from '@/components/ui/input'

describe('Input', () => {
  it('renders input element', () => {
    render(<Input />)
    expect(screen.getByRole('textbox')).toBeInTheDocument()
  })

  it('renders label when provided', () => {
    render(<Input label="Email" />)
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
  })

  it('renders error message', () => {
    render(<Input error="Required field" />)
    expect(screen.getByText('Required field')).toBeInTheDocument()
  })

  it('renders icon when provided', () => {
    render(<Input icon={<span data-testid="search-icon">🔍</span>} />)
    expect(screen.getByTestId('search-icon')).toBeInTheDocument()
  })

  it('applies aria-invalid when error exists', () => {
    render(<Input error="Invalid" />)
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true')
  })

  it('forwards id to input and label htmlFor', () => {
    render(<Input id="my-email" label="Email" />)
    expect(screen.getByLabelText('Email')).toHaveAttribute('id', 'my-email')
  })

  it('forwards placeholder', () => {
    render(<Input placeholder="Enter text" />)
    expect(screen.getByPlaceholderText('Enter text')).toBeInTheDocument()
  })
})
