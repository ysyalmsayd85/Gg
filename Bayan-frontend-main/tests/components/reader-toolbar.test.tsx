import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ReaderToolbar } from '@/components/reader/reader-toolbar'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string, params?: Record<string, any>) => {
      if (key === 'reader.page_of') return `${params?.current} / ${params?.total}`
      if (key === 'reader.percent_complete') return `${params?.percent}%`
      return key
    },
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

describe('ReaderToolbar', () => {
  const defaultProps = {
    visible: true,
    currentPage: 5,
    totalPages: 100,
    isBookmarked: false,
  }

  it('renders with visible state', () => {
    render(<ReaderToolbar {...defaultProps} />)
    expect(screen.getByText('5 / 100')).toBeTruthy()
  })

  it('renders percent complete', () => {
    render(<ReaderToolbar {...defaultProps} />)
    expect(screen.getByText('5%')).toBeTruthy()
  })

  it('shows bookmark button with outline style when not bookmarked', () => {
    render(<ReaderToolbar {...defaultProps} isBookmarked={false} />)
    const btn = screen.getByLabelText('reader.add_bookmark')
    expect(btn).toBeTruthy()
  })

  it('shows bookmark button with filled style when bookmarked', () => {
    render(<ReaderToolbar {...defaultProps} isBookmarked={true} />)
    const btn = screen.getByLabelText('reader.remove_bookmark')
    expect(btn).toBeTruthy()
  })

  it('calls onBack when back button clicked', () => {
    const onBack = vi.fn()
    render(<ReaderToolbar {...defaultProps} onBack={onBack} />)
    fireEvent.click(screen.getByLabelText('common.back'))
    expect(onBack).toHaveBeenCalledOnce()
  })

  it('calls onToggleBookmark when bookmark button clicked', () => {
    const onToggleBookmark = vi.fn()
    render(<ReaderToolbar {...defaultProps} onToggleBookmark={onToggleBookmark} />)
    fireEvent.click(screen.getByLabelText('reader.add_bookmark'))
    expect(onToggleBookmark).toHaveBeenCalledOnce()
  })

  it('calls onOpenSettings when settings button clicked', () => {
    const onOpenSettings = vi.fn()
    render(<ReaderToolbar {...defaultProps} onOpenSettings={onOpenSettings} />)
    fireEvent.click(screen.getByLabelText('reader.settings_title'))
    expect(onOpenSettings).toHaveBeenCalledOnce()
  })

  it('calls onOpenNotes when notes button clicked', () => {
    const onOpenNotes = vi.fn()
    render(<ReaderToolbar {...defaultProps} onOpenNotes={onOpenNotes} />)
    fireEvent.click(screen.getByLabelText('reader.notes_label'))
    expect(onOpenNotes).toHaveBeenCalledOnce()
  })

  it('renders with visible=false (still rendered but animated invisible)', () => {
    const { container } = render(<ReaderToolbar {...defaultProps} visible={false} />)
    expect(container.querySelector('header')).toBeTruthy()
  })

  it('shows empty progress at page 0', () => {
    render(<ReaderToolbar {...defaultProps} currentPage={0} totalPages={100} />)
    expect(screen.getByText('0 / 100')).toBeTruthy()
    expect(screen.getByText('0%')).toBeTruthy()
  })

  it('renders 0% instead of NaN% when totalPages is 0', () => {
    render(<ReaderToolbar {...defaultProps} currentPage={1} totalPages={0} />)
    expect(screen.getByText('1 / 0')).toBeTruthy()
    expect(screen.getByText('0%')).toBeTruthy()
  })

  it('disables the TOC button when there are no chapters', () => {
    render(<ReaderToolbar {...defaultProps} hasChapters={false} onOpenContents={vi.fn()} />)
    expect((screen.getByLabelText('reader.toc') as HTMLButtonElement).disabled).toBe(true)
  })

  it('enables the TOC button and calls onOpenContents when chapters exist', () => {
    const onOpenContents = vi.fn()
    render(<ReaderToolbar {...defaultProps} hasChapters onOpenContents={onOpenContents} />)
    const btn = screen.getByLabelText('reader.toc')
    expect((btn as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(btn)
    expect(onOpenContents).toHaveBeenCalledOnce()
  })

  it('calls onTranslateParagraph when the translate button is clicked (FP-3.5)', () => {
    const onTranslateParagraph = vi.fn()
    render(<ReaderToolbar {...defaultProps} onTranslateParagraph={onTranslateParagraph} />)
    fireEvent.click(screen.getByLabelText('reader.translate_paragraph'))
    expect(onTranslateParagraph).toHaveBeenCalledOnce()
  })
})
