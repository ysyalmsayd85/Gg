import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { NotesPanel } from '@/components/reader/notes-panel'
import type { Note } from '@/lib/types/reader'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string) => {
      const map: Record<string, string> = {
        'reader.highlights_and_notes': 'التمييز والملاحظات',
        'reader.empty_notes': 'لا توجد ملاحظات',
        'reader.page': 'صفحة',
        'reader.remove_note': 'إزالة الملاحظة',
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

const makeNote = (overrides: Partial<Note> = {}): Note => ({
  id: 'note-1',
  page: 5,
  quote: 'اقتباس مهم',
  note: 'ملاحظتي',
  color: '#f59e0b',
  createdAt: '2024-01-15',
  ...overrides,
})

describe('NotesPanel', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <NotesPanel open={false} notes={[]} />,
    )
    expect(container.querySelector('[data-testid="sheet"]')).not.toBeInTheDocument()
  })

  it('renders when open', () => {
    render(<NotesPanel open={true} notes={[]} />)
    expect(screen.getByText('التمييز والملاحظات')).toBeInTheDocument()
  })

  it('shows empty state when no notes', () => {
    render(<NotesPanel open={true} notes={[]} />)
    expect(screen.getByText('لا توجد ملاحظات')).toBeInTheDocument()
  })

  it('renders notes list', () => {
    const notes = [
      makeNote({ id: '1', quote: 'اقتباس أول' }),
      makeNote({ id: '2', quote: 'اقتباس ثاني' }),
    ]
    render(<NotesPanel open={true} notes={notes} />)
    expect(screen.getByText(/اقتباس أول/)).toBeInTheDocument()
    expect(screen.getByText(/اقتباس ثاني/)).toBeInTheDocument()
  })

  it('renders note text when present', () => {
    const notes = [makeNote({ id: '1', note: 'ملاحظة特别' })]
    render(<NotesPanel open={true} notes={notes} />)
    expect(screen.getByText('ملاحظة特别')).toBeInTheDocument()
  })

  it('renders page number for each note', () => {
    const notes = [makeNote({ id: '1', page: 42 })]
    render(<NotesPanel open={true} notes={notes} />)
    expect(screen.getByText(/42/)).toBeInTheDocument()
  })

  it('calls onSelect when note is clicked', () => {
    const onSelect = vi.fn()
    const note = makeNote({ id: 'n-1' })
    render(<NotesPanel open={true} notes={[note]} onSelect={onSelect} />)
    fireEvent.click(screen.getByText(/اقتباس مهم/).closest('button')!)
    expect(onSelect).toHaveBeenCalledWith(note)
  })

  it('calls onRemove when remove button is clicked', () => {
    const onRemove = vi.fn()
    render(
      <NotesPanel
        open={true}
        notes={[makeNote({ id: 'n-1' })]}
        onRemove={onRemove}
      />,
    )
    fireEvent.click(screen.getByLabelText('إزالة الملاحظة'))
    expect(onRemove).toHaveBeenCalledWith('n-1')
  })

  it('shows note count badge', () => {
    const notes = [
      makeNote({ id: '1' }),
      makeNote({ id: '2' }),
      makeNote({ id: '3' }),
    ]
    render(<NotesPanel open={true} notes={notes} />)
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('does not render optional note text when not provided', () => {
    const notes = [makeNote({ id: '1', note: undefined })]
    render(<NotesPanel open={true} notes={notes} />)
    expect(screen.getByText(/اقتباس مهم/)).toBeInTheDocument()
    const stickyNotes = document.querySelectorAll('.lucide-sticky-note')
    expect(stickyNotes).toHaveLength(0)
  })
})
