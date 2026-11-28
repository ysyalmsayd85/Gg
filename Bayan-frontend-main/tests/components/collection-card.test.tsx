import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CollectionCard } from '@/components/library/collection-card'
import type { Collection } from '@/components/library/types'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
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
    button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  },
}))

const makeCollection = (overrides: Partial<Collection> = {}): Collection => ({
  id: '1',
  name: 'Test Collection',
  description: 'A collection for testing',
  covers: [],
  bookCount: 0,
  ...overrides,
})

describe('CollectionCard', () => {
  it('renders collection name and book count', () => {
    render(<CollectionCard collection={makeCollection({ name: 'My Collection', bookCount: 5 })} />)
    expect(screen.getByText('My Collection')).toBeInTheDocument()
    expect(screen.getByText('library.books_count')).toBeInTheDocument()
  })

  it('calls onOpen when clicked', () => {
    const onOpen = vi.fn()
    const collection = makeCollection({ id: '123' })
    render(<CollectionCard collection={collection} onOpen={onOpen} />)
    fireEvent.click(screen.getByRole('button'))
    expect(onOpen).toHaveBeenCalledWith(collection)
  })

  it('renders cover mosaic with 4+ covers', () => {
    const covers = ['/a.jpg', '/b.jpg', '/c.jpg', '/d.jpg', '/e.jpg']
    render(<CollectionCard collection={makeCollection({ covers })} />)
    const imgs = screen.getAllByRole('img')
    expect(imgs).toHaveLength(4)
  })

  it('renders cover mosaic with 1-3 covers', () => {
    const covers = ['/a.jpg', '/b.jpg', '/c.jpg']
    render(<CollectionCard collection={makeCollection({ covers })} />)
    const imgs = screen.getAllByRole('img')
    expect(imgs).toHaveLength(3)
  })

  it('renders library icon placeholder when no covers', () => {
    const { container } = render(<CollectionCard collection={makeCollection({ covers: [] })} />)
    expect(screen.queryAllByRole('img')).toHaveLength(0)
    const svg = container.querySelector('svg')
    expect(svg).toBeInTheDocument()
  })

  it('applies colSpan class when provided', () => {
    const { container } = render(<CollectionCard collection={makeCollection()} colSpan="col-span-2" />)
    const button = container.firstChild
    expect(button).toHaveClass('col-span-2')
  })
})
