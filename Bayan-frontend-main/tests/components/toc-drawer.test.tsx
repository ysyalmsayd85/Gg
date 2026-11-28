import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { TocDrawer } from '@/components/reader/toc-drawer'
import type { Chapter } from '@/lib/types/reader'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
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

const chapters: Chapter[] = [
  { title: 'المقدمة', start_index: 0 },
  { title: 'الفصل الأول', start_index: 12 },
]

describe('TocDrawer', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<TocDrawer open={false} chapters={chapters} />)
    expect(container.querySelector('[data-testid="sheet"]')).not.toBeInTheDocument()
  })

  it('lists chapter titles with numbering and the header count', () => {
    render(<TocDrawer open={true} chapters={chapters} />)
    expect(screen.getByText('reader.toc')).toBeInTheDocument()
    expect(screen.getByTestId('toc-count')).toHaveTextContent('2')
    expect(screen.getByText('المقدمة')).toBeInTheDocument()
    expect(screen.getByText('الفصل الأول')).toBeInTheDocument()
  })

  it('shows the empty state when there are no chapters', () => {
    render(<TocDrawer open={true} chapters={[]} />)
    expect(screen.getByText('reader.empty_toc')).toBeInTheDocument()
  })

  it('marks the active chapter via aria-current', () => {
    render(<TocDrawer open={true} chapters={chapters} activeStartIndex={12} />)
    const active = screen.getByText('الفصل الأول').closest('button')
    expect(active).toHaveAttribute('aria-current', 'true')
    const inactive = screen.getByText('المقدمة').closest('button')
    expect(inactive?.getAttribute('aria-current')).toBeNull()
  })

  it('shows each chapter page number derived from backend pages', () => {
    render(<TocDrawer open={true} chapters={chapters} pages={[1, 1, 1, 3]} />)
    // start_index 0 → pages[0] = 1 ; start_index 12 clamps to last entry = 3
    expect(screen.getByText(`reader.page 1`)).toBeInTheDocument()
    expect(screen.getByText(`reader.page 3`)).toBeInTheDocument()
  })

  it('hides page chips when backend pages are unavailable', () => {
    render(<TocDrawer open={true} chapters={chapters} />)
    expect(screen.queryByText(/reader\.page/)).toBeNull()
  })

  it('calls onSelect with the chosen chapter', () => {
    const onSelect = vi.fn()
    const onClose = vi.fn()
    render(<TocDrawer open={true} chapters={chapters} onSelect={onSelect} onClose={onClose} />)
    fireEvent.click(screen.getByText('الفصل الأول'))
    expect(onSelect).toHaveBeenCalledWith(chapters[1])
  })
})
