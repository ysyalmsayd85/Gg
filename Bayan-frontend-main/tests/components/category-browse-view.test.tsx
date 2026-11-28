import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CategoryBrowseView } from '@/components/explore/category-browse-view'
import type { CategoryNode } from '@/lib/types/explore'

const push = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), forward: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/explore',
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string, params?: Record<string, string | number>) =>
      key === 'explore.book_count' && params ? `${params.count} كتاب` : key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const node: CategoryNode = {
  id: 'c1',
  name: 'Fiction',
  count: 1000,
  children: [
    { id: 'c1-1', name: 'Arabic Novels', count: 300, bg: '#111', fg: '#fff' },
    { id: 'c1-2', name: 'Sci-Fi', count: 150 },
    { id: 'c1-3', name: 'Empty Category', count: 0 },
  ],
}

beforeEach(() => {
  push.mockClear()
})

describe('CategoryBrowseView', () => {
  it('renders the parent node name as the page heading', () => {
    render(<CategoryBrowseView node={node} />)
    expect(screen.getByRole('heading', { name: 'Fiction' })).toBeInTheDocument()
  })

  it('renders one tile per child category', () => {
    render(<CategoryBrowseView node={node} />)
    expect(screen.getByText('Arabic Novels')).toBeInTheDocument()
    expect(screen.getByText('Sci-Fi')).toBeInTheDocument()
    expect(screen.getByText('Empty Category')).toBeInTheDocument()
  })

  it('does not render the parent as a child tile', () => {
    render(<CategoryBrowseView node={node} />)
    expect(screen.getAllByText('Fiction')).toHaveLength(1)
  })

  it('labels each tile with its category name for screen readers', () => {
    render(<CategoryBrowseView node={node} />)
    expect(screen.getByRole('button', { name: 'Arabic Novels' })).toBeInTheDocument()
  })

  it('shows a localized book count only for children with count > 0', () => {
    render(<CategoryBrowseView node={node} />)
    // Counts are pre-formatted with getIntlLocale('ar') → 'ar-EG' → Arabic-Indic.
    expect(screen.getByText('٣٠٠ كتاب')).toBeInTheDocument()
    expect(screen.getByText('١٥٠ كتاب')).toBeInTheDocument()
    expect(screen.queryByText('٠ كتاب')).not.toBeInTheDocument()
  })

  it('navigates to the category filter when a tile is clicked', () => {
    render(<CategoryBrowseView node={node} />)
    fireEvent.click(screen.getByRole('button', { name: 'Sci-Fi' }))
    expect(push).toHaveBeenCalledWith('/explore?category=c1-2')
  })

  it('passes the raw child id through to the URL', () => {
    render(<CategoryBrowseView node={node} />)
    fireEvent.click(screen.getByRole('button', { name: 'Arabic Novels' }))
    expect(push).toHaveBeenCalledWith('/explore?category=c1-1')
  })

  it('navigates back to /explore via the back button', () => {
    render(<CategoryBrowseView node={node} />)
    fireEvent.click(screen.getByRole('button', { name: 'explore.back_to_browse' }))
    expect(push).toHaveBeenCalledWith('/explore')
  })

  it('renders the heading and back button with no children', () => {
    render(<CategoryBrowseView node={{ id: 'c9', name: 'Empty', count: 0 }} />)
    expect(screen.getByRole('heading', { name: 'Empty' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'explore.back_to_browse' })).toBeInTheDocument()
  })

  it('falls back to the category color map when a child has no explicit colors', () => {
    const { container } = render(<CategoryBrowseView node={node} />)
    // Sci-Fi has no bg/fg of its own, so the icon chip falls back to the map.
    const chips = container.querySelectorAll('span.grid.size-12')
    expect(chips).toHaveLength(3)
    // Arabic Novels (explicit colors) must win over the map.
    expect(chips[0]).toHaveStyle({ backgroundColor: '#111', color: '#fff' })
  })
})
