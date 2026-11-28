import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BookOptionsMenu } from '@/components/library/book-options-menu'
import type { LibraryBook } from '@/components/library/types'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@base-ui/react/menu', () => ({
  Menu: {
    Root: ({ children }: any) => <div data-testid="menu-root">{children}</div>,
    Trigger: ({ children, ...props }: any) => {
      const { render: _render, ...rest } = props
      return <button {...rest}>{children}</button>
    },
    Portal: ({ children }: any) => <div>{children}</div>,
    Positioner: ({ children }: any) => <div>{children}</div>,
    Popup: ({ children, className }: any) => (
      <div data-testid="menu-popup" className={className}>{children}</div>
    ),
    Item: ({ children, className, ...props }: any) => (
      <div {...props} className={className} role="menuitem">{children}</div>
    ),
    Separator: () => <hr />,
  },
}))

const book: LibraryBook = {
  id: 'b1',
  title: 'كتاب الفقه',
  author: 'المؤلف',
  cover: '/cover.jpg',
}

describe('BookOptionsMenu', () => {
  it('renders an accessible options trigger', () => {
    render(<BookOptionsMenu book={book} />)
    expect(screen.getByLabelText('book.options_label')).toBeTruthy()
  })

  it('renders open, add-to-collection and destructive remove actions', () => {
    render(<BookOptionsMenu book={book} onOpen={vi.fn()} onAddToCollection={vi.fn()} onRemove={vi.fn()} />)
    expect(screen.getByRole('menuitem', { name: 'common.open' })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: /library.add_to_collection/ })).toBeTruthy()
    const remove = screen.getByRole('menuitem', { name: /library.remove_book/ })
    expect(remove.getAttribute('data-variant')).toBe('destructive')
  })

  it('invokes onRemove with the book when remove is clicked', () => {
    const onOpen = vi.fn()
    const onAddToCollection = vi.fn()
    const onRemove = vi.fn()
    render(<BookOptionsMenu book={book} onOpen={onOpen} onAddToCollection={onAddToCollection} onRemove={onRemove} />)

    fireEvent.click(screen.getByRole('menuitem', { name: /library.remove_book/ }))
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledWith(book)
    expect(onOpen).not.toHaveBeenCalled()
    expect(onAddToCollection).not.toHaveBeenCalled()
  })

  it('invokes onOpen and onAddToCollection with the book', () => {
    const onOpen = vi.fn()
    const onAddToCollection = vi.fn()
    const onRemove = vi.fn()
    render(<BookOptionsMenu book={book} onOpen={onOpen} onAddToCollection={onAddToCollection} onRemove={onRemove} />)

    fireEvent.click(screen.getByRole('menuitem', { name: 'common.open' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /library.add_to_collection/ }))
    expect(onOpen).toHaveBeenCalledWith(book)
    expect(onAddToCollection).toHaveBeenCalledWith(book)
    expect(onRemove).not.toHaveBeenCalled()
  })

  it('hides the separator and actions whose handlers are not provided', () => {
    render(<BookOptionsMenu book={book} onRemove={vi.fn()} />)
    expect(screen.queryByRole('menuitem', { name: 'common.open' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: /library.add_to_collection/ })).toBeNull()
    expect(screen.getByRole('menuitem', { name: /library.remove_book/ })).toBeTruthy()
    expect(screen.queryByTestId('menu-popup')?.querySelector('hr')).toBeNull()
  })
})
