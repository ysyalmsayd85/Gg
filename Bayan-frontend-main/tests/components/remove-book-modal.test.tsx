import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { RemoveBookModal } from '@/components/library/remove-book-modal'
import type { LibraryBook } from '@/components/library/types'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string, params?: Record<string, any>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}))

const book: LibraryBook = {
  id: 'b1',
  title: 'كتاب الفقه',
  author: 'المؤلف',
  cover: '/cover.jpg',
}

describe('RemoveBookModal', () => {
  it('renders nothing when there is no removal candidate', () => {
    const { container } = render(
      <RemoveBookModal book={null} onConfirm={vi.fn()} onCancel={vi.fn()} />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('asks for explicit confirmation naming the book', () => {
    render(<RemoveBookModal book={book} onConfirm={vi.fn()} onCancel={vi.fn()} />)
    expect(screen.getByRole('dialog', { hidden: false })).toBeTruthy()
    expect(screen.getByText(/library.remove_book_confirm_title/)).toBeTruthy()
    const desc = screen.getByText(/library.remove_book_confirm_desc/)
    expect(desc.textContent).toContain('كتاب الفقه')
  })

  it('does not confirm when cancelled', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(<RemoveBookModal book={book} onConfirm={onConfirm} onCancel={onCancel} />)

    fireEvent.click(screen.getByRole('button', { name: 'common.cancel' }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('confirms removal only via the destructive action', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(<RemoveBookModal book={book} onConfirm={onConfirm} onCancel={onCancel} />)

    fireEvent.click(screen.getByRole('button', { name: /library.remove_book/ }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onConfirm).toHaveBeenCalledWith(book)
    expect(onCancel).not.toHaveBeenCalled()
  })
})
