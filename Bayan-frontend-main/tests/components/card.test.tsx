import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Card, CardTitle, CardDescription } from '@/components/ui/card'

describe('Card', () => {
  it('renders children', () => {
    render(<Card><p>Hello</p></Card>)
    expect(screen.getByText('Hello')).toBeInTheDocument()
  })

  it('renders CardTitle', () => {
    render(<CardTitle>My Title</CardTitle>)
    expect(screen.getByText('My Title')).toBeInTheDocument()
  })

  it('renders CardDescription', () => {
    render(<CardDescription>Description text</CardDescription>)
    expect(screen.getByText('Description text')).toBeInTheDocument()
  })
})
