import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { LibraryList } from '@/components/library/library-list'
import type { LibraryBook } from '@/components/library/types'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string, params?: Record<string, any>) => {
      if (key === 'book.cover_alt') return `Cover: ${params?.title}`
      return key
    },
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('next/image', () => ({
  __esModule: true,
  default: (props: any) => <img {...props} alt={props.alt} />,
}))

vi.mock('framer-motion', () => ({
  motion: {
    li: ({ children, ...props }: any) => <li {...props}>{children}</li>,
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}))

const mockBooks: LibraryBook[] = [
  { id: '1', title: 'Book One', author: 'Author A', cover: '/cover1.jpg', dateAdded: new Date(), progress: 50 },
  { id: '2', title: 'Book Two', author: 'Author B', cover: '', dateAdded: new Date(), progress: 100 },
]

describe('LibraryList', () => {
  it('renders a list of books', () => {
    render(<LibraryList books={mockBooks} />)
    expect(screen.getByText('Book One')).toBeTruthy()
    expect(screen.getByText('Book Two')).toBeTruthy()
  })

  it('calls onOpenBook when a book is clicked', () => {
    const onOpenBook = vi.fn()
    render(<LibraryList books={mockBooks} onOpenBook={onOpenBook} />)
    fireEvent.click(screen.getByText('Book One'))
    expect(onOpenBook).toHaveBeenCalledWith(mockBooks[0])
  })

  it('calls onOpenBook on Enter key', () => {
    const onOpenBook = vi.fn()
    render(<LibraryList books={mockBooks} onOpenBook={onOpenBook} />)
    fireEvent.keyDown(screen.getByText('Book One').closest('[role="button"]')!, { key: 'Enter' })
    expect(onOpenBook).toHaveBeenCalledWith(mockBooks[0])
  })

  it('calls onOpenBook on Space key', () => {
    const onOpenBook = vi.fn()
    render(<LibraryList books={mockBooks} onOpenBook={onOpenBook} />)
    fireEvent.keyDown(screen.getByText('Book One').closest('[role="button"]')!, { key: ' ' })
    expect(onOpenBook).toHaveBeenCalledWith(mockBooks[0])
  })

  it('renders placeholder image when no cover', () => {
    render(<LibraryList books={mockBooks} />)
    const imgs = screen.getAllByRole('img')
    expect(imgs[1]).toHaveAttribute('src', '/placeholder.svg')
  })

  it('renders empty list', () => {
    const { container } = render(<LibraryList books={[]} />)
    expect(container.querySelector('ul')?.children.length).toBe(0)
  })
})
