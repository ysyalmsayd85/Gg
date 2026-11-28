import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'

import { BookCardSkeleton, BookGridSkeleton, BookDetailSkeleton } from '@/components/skeletons'

describe('skeletons', () => {
  it('renders BookCardSkeleton', () => {
    const { container } = render(<BookCardSkeleton />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders BookGridSkeleton with default count', () => {
    const { container } = render(<BookGridSkeleton />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders BookGridSkeleton with custom count', () => {
    const { container } = render(<BookGridSkeleton count={4} />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders BookDetailSkeleton', () => {
    const { container } = render(<BookDetailSkeleton />)
    expect(container.firstChild).toBeTruthy()
  })
})
