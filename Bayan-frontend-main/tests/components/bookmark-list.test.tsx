import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BookmarkList } from '@/components/reader/bookmark-list'
import type { Bookmark } from '@/lib/types/reader'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string) => {
      const map: Record<string, string> = {
        'reader.bookmarks': 'الإشارات المرجعية',
        'reader.empty_bookmarks': 'لا توجد إشارات مرجعية',
        'reader.page': 'صفحة',
        'reader.remove_bookmark': 'إزالة الإشارة المرجعية',
      }
      return map[key] ?? key
    },
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/components/ui/sheet', () => ({
  Sheet: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? <div data-testid="sheet">{children}</div> : null,
  SheetContent: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
    <div {...props}>{children}</div>
  ),
  SheetHeader: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
    <div {...props}>{children}</div>
  ),
  SheetTitle: ({ children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
    <h2 {...props}>{children}</h2>
  ),
}))

const makeBookmark = (overrides: Partial<Bookmark> = {}): Bookmark => ({
  id: 'bm-1',
  page: 10,
  label: 'فصل重要',
  savedAt: '2024-01-15',
  ...overrides,
})

describe('BookmarkList', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <BookmarkList open={false} bookmarks={[]} currentPage={1} />,
    )
    expect(container.querySelector('[data-testid="sheet"]')).not.toBeInTheDocument()
  })

  it('renders when open', () => {
    render(
      <BookmarkList open={true} bookmarks={[]} currentPage={1} />,
    )
    expect(screen.getByText('الإشارات المرجعية')).toBeInTheDocument()
  })

  it('shows count badge', () => {
    const bookmarks = [makeBookmark({ id: '1' }), makeBookmark({ id: '2' })]
    render(
      <BookmarkList open={true} bookmarks={bookmarks} currentPage={1} />,
    )
    expect(screen.getByText('2')).toBeInTheDocument()
  })

  it('shows empty state when no bookmarks', () => {
    render(
      <BookmarkList open={true} bookmarks={[]} currentPage={1} />,
    )
    expect(screen.getByText('لا توجد إشارات مرجعية')).toBeInTheDocument()
  })

  it('renders bookmark list items', () => {
    const bookmarks = [
      makeBookmark({ id: '1', page: 5, label: 'مقدمة' }),
      makeBookmark({ id: '2', page: 10, label: 'فصل أول' }),
    ]
    render(
      <BookmarkList open={true} bookmarks={bookmarks} currentPage={1} />,
    )
    expect(screen.getByText('مقدمة')).toBeInTheDocument()
    expect(screen.getByText('فصل أول')).toBeInTheDocument()
  })

  it('calls onSelect when bookmark is clicked', () => {
    const onSelect = vi.fn()
    const bookmark = makeBookmark({ id: 'bm-1' })
    render(
      <BookmarkList
        open={true}
        bookmarks={[bookmark]}
        currentPage={1}
        onSelect={onSelect}
      />,
    )
    const pageEl = screen.getByText('10')
    const button = pageEl.closest('button')!
    fireEvent.click(button)
    expect(onSelect).toHaveBeenCalledWith(bookmark)
  })

  it('calls onRemove when remove button is clicked', () => {
    const onRemove = vi.fn()
    render(
      <BookmarkList
        open={true}
        bookmarks={[makeBookmark({ id: 'bm-1' })]}
        currentPage={1}
        onRemove={onRemove}
      />,
    )
    fireEvent.click(screen.getByLabelText('إزالة الإشارة المرجعية'))
    expect(onRemove).toHaveBeenCalledWith('bm-1')
  })

  it('highlights current page bookmark', () => {
    const bookmarks = [
      makeBookmark({ id: '1', page: 5, label: 'صفحة 5' }),
      makeBookmark({ id: '2', page: 10, label: 'صفحة 10' }),
    ]
    const { container } = render(
      <BookmarkList open={true} bookmarks={bookmarks} currentPage={5} />,
    )
    const items = container.querySelectorAll('[class*="border-primary"]')
    expect(items.length).toBeGreaterThanOrEqual(1)
  })
})
