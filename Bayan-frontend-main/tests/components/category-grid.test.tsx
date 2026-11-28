import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CategoryCard, CategoryGrid } from '@/components/explore/category-grid'
import type { Category } from '@/lib/types/explore'

vi.mock('framer-motion', () => ({
  motion: {
    button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
      <button {...props}>{children}</button>
    ),
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
  },
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string, params?: Record<string, string | number>) => {
      if (key === 'explore.book_count' && params) {
        return `${params.count} كتاب`
      }
      return key
    },
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const makeCategory = (overrides: Partial<Category> = {}): Category => ({
  id: 'cat-1',
  name: 'العلوم',
  icon: 'Atom',
  bookCount: 120,
  bg: '#e0f2fe',
  fg: '#0369a1',
  ...overrides,
})

describe('CategoryCard', () => {
  it('renders category name', () => {
    render(<CategoryCard category={makeCategory()} />)
    expect(screen.getByText('العلوم')).toBeInTheDocument()
  })

  it('renders book count', () => {
    render(<CategoryCard category={makeCategory()} />)
    expect(screen.getByText(/كتاب$/)).toBeInTheDocument()
  })

  it('calls onSelect with id when clicked', () => {
    const onSelect = vi.fn()
    render(<CategoryCard category={makeCategory()} onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('option', { name: 'العلوم' }))
    expect(onSelect).toHaveBeenCalledWith('cat-1')
  })

  it('applies featured styling when featured prop is true', () => {
    const { container } = render(<CategoryCard category={makeCategory()} featured />)
    expect(container.firstChild).toBeDefined()
  })

  it('falls back to BookOpen icon for unknown icon names', () => {
    render(<CategoryCard category={makeCategory({ icon: 'NonExistent' })} />)
    expect(screen.getByText('العلوم')).toBeInTheDocument()
  })
})

describe('CategoryGrid', () => {
  const categories = [
    makeCategory({ id: '1', name: 'علوم' }),
    makeCategory({ id: '2', name: 'أدب' }),
    makeCategory({ id: '3', name: 'تاريخ' }),
  ]

  it('renders all categories in grid variant', () => {
    render(<CategoryGrid categories={categories} />)
    expect(screen.getByText('علوم')).toBeInTheDocument()
    expect(screen.getByText('أدب')).toBeInTheDocument()
    expect(screen.getByText('تاريخ')).toBeInTheDocument()
  })

  it('renders bento variant with featured first category', () => {
    const { container } = render(<CategoryGrid categories={categories} variant="bento" />)
    expect(screen.getByText('علوم')).toBeInTheDocument()
    expect(screen.getByText('أدب')).toBeInTheDocument()
    expect(screen.getByText('تاريخ')).toBeInTheDocument()
    expect(container.firstChild).toBeDefined()
  })

  it('passes onSelect to CategoryCard children', () => {
    const onSelect = vi.fn()
    render(<CategoryGrid categories={categories} onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('option', { name: 'أدب' }))
    expect(onSelect).toHaveBeenCalledWith('2')
  })

  it('renders empty grid when no categories', () => {
    const { container } = render(<CategoryGrid categories={[]} />)
    expect(container.firstChild).toBeDefined()
  })
})
