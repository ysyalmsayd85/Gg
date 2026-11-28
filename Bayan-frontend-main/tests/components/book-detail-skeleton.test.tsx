import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { BookDetailSkeleton } from '@/components/explore/book-detail-skeleton'

describe('BookDetailSkeleton', () => {
  it('renders without crashing', () => {
    const { container } = render(<BookDetailSkeleton />)
    expect(container.firstChild).toBeDefined()
  })

  it('renders shimmer elements for loading placeholders', () => {
    const { container } = render(<BookDetailSkeleton />)
    const shimmerElements = container.querySelectorAll('[class*="animate-"]')
    expect(shimmerElements.length).toBeGreaterThan(0)
  })

  it('has the correct structure with header and content', () => {
    const { container } = render(<BookDetailSkeleton />)
    expect(container.querySelector('[class*="bg-accent"]')).toBeInTheDocument()
    expect(container.querySelector('[class*="max-w-3xl"]')).toBeInTheDocument()
  })
})
