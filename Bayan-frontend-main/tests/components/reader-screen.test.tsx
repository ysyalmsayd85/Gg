import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { ReaderScreen } from '@/components/reader/reader-screen'
import type { BookMeta, Bookmark, Note, ThemePreset } from '@/lib/types/reader'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/lib/feature-flags', () => ({
  isFeatureEnabled: vi.fn().mockReturnValue(true),
  FEATURE_FLAGS: {},
}))

// T2.4: capture Virtuoso props so tests can drive rangeChanged / scrollToIndex
// without a real virtualizer (jsdom has no layout).
const virtuosoProbe = vi.hoisted(() => ({
  last: null as Record<string, any> | null,
  scrolledTo: [] as Array<{ index: number; align?: string }>,
}))

vi.mock('react-virtuoso', () => ({
  Virtuoso: (props: Record<string, any>) => {
    virtuosoProbe.last = props
    const refObj = props?.ref ?? props?.virtuosoRef
    if (refObj && !refObj.current) {
      refObj.current = {
        scrollToIndex: (arg: { index: number; align?: string }) => {
          virtuosoProbe.scrolledTo.push(arg)
        },
      }
    }
    return <div data-testid="virtuoso-list" />
  },
}))

vi.mock('@/components/reader/reader-toolbar', () => ({
  ReaderToolbar: (props: any) => (
    <div data-testid="reader-toolbar" data-visible={props.visible} data-bookmarked={props.isBookmarked}>
      <button data-testid="toolbar-bookmark" onClick={props.onToggleBookmark}>toggle</button>
      <button data-testid="toolbar-toc" onClick={props.onOpenContents} disabled={!props.hasChapters}>toc</button>
    </div>
  ),
}))

vi.mock('@/components/reader/reader-settings', () => ({
  ReaderSettings: (props: any) => <div data-testid="reader-settings" data-open={props.open}>Settings</div>,
}))

vi.mock('@/components/reader/bookmark-list', () => ({
  BookmarkList: (props: any) => (
    <div data-testid="bookmark-list" data-open={props.open}>
      <button
        data-testid="bookmark-select"
        onClick={() => props.onSelect?.({ id: 'bm1', page: 10, label: 'x', savedAt: '' })}
      >
        select
      </button>
      <button data-testid="bookmark-remove" onClick={() => props.onRemove?.('bm1')}>remove</button>
    </div>
  ),
}))

vi.mock('@/components/reader/notes-panel', () => ({
  NotesPanel: (props: any) => (
    <div data-testid="notes-panel" data-open={props.open}>
      <button data-testid="note-remove" onClick={() => props.onRemove?.('n1')}>remove</button>
    </div>
  ),
}))

vi.mock('@/components/reader/highlight-overlay', () => ({
  HighlightOverlay: (props: any) => (
    <div data-testid="highlight-overlay" data-open={props.open} data-top={props.position?.top} data-left={props.position?.left}>
      <button data-testid="overlay-note" onClick={props.onNote}>Note</button>
      <button data-testid="overlay-highlight" onClick={props.onHighlight}>Highlight</button>
      <button data-testid="overlay-share" onClick={props.onShare}>Share</button>
    </div>
  ),
}))

vi.mock('@/components/reader/note-composer', () => ({
  NoteComposer: (props: any) => (
    <div data-testid="note-composer" data-open={props.open}>
      <button data-testid="composer-save" onClick={() => props.onSave?.('typed note')}>save</button>
      <button data-testid="composer-save-empty" onClick={() => props.onSave?.('')}>save empty</button>
      <button data-testid="composer-cancel" onClick={props.onCancel}>cancel</button>
    </div>
  ),
}))

vi.mock('@/components/reader/toc-drawer', () => ({
  TocDrawer: (props: any) => (
    <div data-testid="toc-drawer" data-open={props.open} data-active={props.activeStartIndex}>
      <button data-testid="toc-select" onClick={() => props.onSelect?.({ title: 'Chapter 2', start_index: 1 })}>select</button>
    </div>
  ),
}))

vi.mock('@/components/reader/highlight-actions', () => ({
  HighlightActionsPopover: (props: any) => (
    <div data-testid="highlight-actions" data-open={props.open} data-color={props.color}>
      <button data-testid="actions-recolor" onClick={() => props.onRecolor?.('#22c55e')}>recolor</button>
      <button data-testid="actions-delete" onClick={() => props.onDelete?.()}>delete</button>
    </div>
  ),
}))

vi.mock('@/components/reader/reading-progress', () => ({
  ReadingProgress: (props: any) => (
    <div data-testid="reading-progress" data-current={props.currentPage} data-total={props.totalPages}>Progress</div>
  ),
}))

vi.mock('@/components/reader/report-dialog', () => ({
  ReportDialog: (props: any) => <div data-testid="report-dialog" data-open={props.open}>Report</div>,
}))

import { isFeatureEnabled } from '@/lib/feature-flags'

const mockBook: BookMeta = {
  title: 'Test Book',
  author: 'Author',
  currentPage: 5,
  totalPages: 100,
}

const mockPresets: ThemePreset[] = [
  { id: 'day', label: 'Day', swatchBg: '#fff', swatchFg: '#000' },
  { id: 'warm', label: 'Warm', swatchBg: '#f5e6c8', swatchFg: '#5b4636' },
]

const mockBookmarks: Bookmark[] = [
  { id: 'bm1', page: 10, label: 'Chapter 2', savedAt: new Date().toISOString() },
]

const mockNotes: Note[] = [
  { id: 'n1', page: 15, quote: 'A quote', note: 'Important note', color: '#1D4ED8', createdAt: new Date().toISOString() },
]

function mockSelection(text: string) {
  const removeAllRanges = vi.fn()
  vi.spyOn(window, 'getSelection').mockReturnValue({
    isCollapsed: false,
    toString: () => text,
    getRangeAt: () => ({
      getBoundingClientRect: () => ({ top: 10, left: 20, width: 100, height: 20, right: 120, bottom: 30 }),
    }),
    removeAllRanges,
    removeRange: vi.fn(),
    addRange: vi.fn(),
    containsNode: vi.fn(),
    getRangeCount: vi.fn().mockReturnValue(1),
    collapse: vi.fn(),
    extend: vi.fn(),
    collapseToStart: vi.fn(),
    collapseToEnd: vi.fn(),
    selectAllChildren: vi.fn(),
    deleteFromDocument: vi.fn(),
  } as unknown as Selection)
  return removeAllRanges
}

describe('ReaderScreen', () => {
  const onAddBookmark = vi.fn()
  const onRemoveBookmark = vi.fn()
  const onAddNote = vi.fn()
  const onAddHighlight = vi.fn()
  const onRemoveNote = vi.fn()
  const onGoToPage = vi.fn()
  const onSetCurrentPage = vi.fn()

  const defaultProps = {
    book: mockBook,
    paragraphs: ['Paragraph 1', 'Paragraph 2'],
    bookmarks: mockBookmarks,
    notes: mockNotes,
    presets: mockPresets,
    bookId: '1',
    onAddBookmark,
    onRemoveBookmark,
    onAddNote,
    onAddHighlight,
    onRemoveNote,
    onGoToPage,
    onSetCurrentPage,
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
  })

  it('renders book metadata', () => {
    render(<ReaderScreen {...defaultProps} />)
    expect(screen.getByText('Test Book')).toBeTruthy()
    expect(screen.getByText('Author')).toBeTruthy()
  })

  it('renders paragraphs', () => {
    const { container } = render(<ReaderScreen {...defaultProps} />)
    expect(container.querySelector('[data-paragraph-index="0"]')?.textContent).toContain('Paragraph 1')
    expect(container.querySelector('[data-paragraph-index="1"]')?.textContent).toContain('Paragraph 2')
  })

  it('renders page indicator', () => {
    render(<ReaderScreen {...defaultProps} />)
    expect(screen.getByText((content) => content.includes('reader.page') && content.includes('5'))).toBeTruthy()
  })

  it('renders toolbar', () => {
    render(<ReaderScreen {...defaultProps} />)
    expect(screen.getByTestId('reader-toolbar')).toBeTruthy()
  })

  it('renders reading progress', () => {
    render(<ReaderScreen {...defaultProps} />)
    expect(screen.getByTestId('reading-progress')).toBeTruthy()
  })

  it('renders report link when CONTENT_REPORTING enabled', () => {
    render(<ReaderScreen {...defaultProps} />)
    expect(screen.getByText('report.report_content')).toBeTruthy()
  })

  it('hides report link when CONTENT_REPORTING disabled', () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(false)
    render(<ReaderScreen {...defaultProps} />)
    expect(screen.queryByText('report.report_content')).toBeNull()
  })

  it('toggles chrome visibility on surface tap', () => {
    render(<ReaderScreen {...defaultProps} />)
    const surface = screen.getByText('Test Book').closest('article')!
    fireEvent.click(surface)
    const toolbar = screen.getByTestId('reader-toolbar')
    expect(toolbar.getAttribute('data-visible')).toBe('false')
    fireEvent.click(surface)
  })

  it('opens report dialog when report button clicked', () => {
    render(<ReaderScreen {...defaultProps} />)
    const reportBtn = screen.getByText('report.report_content')
    fireEvent.click(reportBtn)
    expect(screen.getByTestId('report-dialog').getAttribute('data-open')).toBe('true')
  })

  it('adds a bookmark when current page is not bookmarked', () => {
    render(<ReaderScreen {...defaultProps} />)
    fireEvent.click(screen.getByTestId('toolbar-bookmark'))
    expect(onAddBookmark).toHaveBeenCalledTimes(1)
    expect(onRemoveBookmark).not.toHaveBeenCalled()
  })

  it('removes the bookmark when current page is bookmarked', () => {
    const bookmarkedProps = {
      ...defaultProps,
      book: { ...mockBook, currentPage: 10 },
      bookmarks: [{ id: 'bm1', page: 10, label: 'Chapter 2', savedAt: '' }],
    }
    render(<ReaderScreen {...bookmarkedProps} />)
    expect(screen.getByTestId('reader-toolbar').getAttribute('data-bookmarked')).toBe('true')
    fireEvent.click(screen.getByTestId('toolbar-bookmark'))
    expect(onRemoveBookmark).toHaveBeenCalledWith('bm1')
    expect(onAddBookmark).not.toHaveBeenCalled()
  })

  it('opens the note composer from the selection overlay', () => {
    mockSelection('selected text')
    render(<ReaderScreen {...defaultProps} />)
    const region = screen.getByRole('region')
    fireEvent.mouseUp(region)
    expect(screen.getByTestId('highlight-overlay').getAttribute('data-open')).toBe('true')
    fireEvent.click(screen.getByTestId('overlay-note'))
    expect(screen.getByTestId('note-composer').getAttribute('data-open')).toBe('true')
    expect(screen.getByTestId('highlight-overlay').getAttribute('data-open')).toBe('false')
    expect(onAddNote).not.toHaveBeenCalled()
  })

  it('saves a note with the authored text through onAddNote', () => {
    mockSelection('selected text')
    render(<ReaderScreen {...defaultProps} />)
    fireEvent.mouseUp(screen.getByRole('region'))
    fireEvent.click(screen.getByTestId('overlay-note'))
    fireEvent.click(screen.getByTestId('composer-save'))
    expect(onAddNote).toHaveBeenCalledWith({ quote: 'selected text', note: 'typed note' })
    expect(screen.getByTestId('note-composer').getAttribute('data-open')).toBe('false')
  })

  it('saves a quote-only note when the composer is submitted empty', () => {
    mockSelection('selected text')
    render(<ReaderScreen {...defaultProps} />)
    fireEvent.mouseUp(screen.getByRole('region'))
    fireEvent.click(screen.getByTestId('overlay-note'))
    fireEvent.click(screen.getByTestId('composer-save-empty'))
    expect(onAddNote).toHaveBeenCalledWith({ quote: 'selected text' })
  })

  it('cancels the note composer without saving', () => {
    const removeAllRanges = mockSelection('selected text')
    render(<ReaderScreen {...defaultProps} />)
    fireEvent.mouseUp(screen.getByRole('region'))
    fireEvent.click(screen.getByTestId('overlay-note'))
    fireEvent.click(screen.getByTestId('composer-cancel'))
    expect(onAddNote).not.toHaveBeenCalled()
    expect(removeAllRanges).toHaveBeenCalled()
    expect(screen.getByTestId('note-composer').getAttribute('data-open')).toBe('false')
  })

  it('creates a highlight from the text selection overlay', () => {
    mockSelection('highlight me')
    render(<ReaderScreen {...defaultProps} />)
    fireEvent.mouseUp(screen.getByRole('region'))
    fireEvent.click(screen.getByTestId('overlay-highlight'))
    expect(onAddHighlight).toHaveBeenCalledWith('highlight me', undefined)
  })

  it('passes a computed anchor when the selection is inside one paragraph', () => {
    const { container } = render(<ReaderScreen {...defaultProps} />)
    const paragraph = container.querySelector('[data-paragraph-index="0"]')!
    // Paragraphs are split into word-level spans; the first word span holds the
    // "Paragraph" text node we want to select.
    const firstWord = paragraph.querySelector('[data-word-index="0"]')!
    const textNode = firstWord.firstChild as Text
    const range = document.createRange()
    range.setStart(textNode, 0)
    range.setEnd(textNode, 7)
    range.getBoundingClientRect = () =>
      ({ top: 10, left: 20, width: 100, height: 20 } as DOMRect)

    const removeAllRanges = vi.fn()
    vi.spyOn(window, 'getSelection').mockReturnValue({
      isCollapsed: false,
      toString: () => 'Paragraph',
      rangeCount: 1,
      getRangeAt: () => range,
      removeAllRanges,
    } as unknown as Selection)

    fireEvent.mouseUp(screen.getByRole('region'))
    fireEvent.click(screen.getByTestId('overlay-highlight'))
    expect(onAddHighlight).toHaveBeenCalledWith('Paragraph', {
      paragraph_index: 0,
      start_offset: 0,
      end_offset: 7,
    })
  })

  it('closes overlay without action on empty selection', () => {
    mockSelection('   ')
    render(<ReaderScreen {...defaultProps} />)
    fireEvent.mouseUp(screen.getByRole('region'))
    expect(screen.getByTestId('highlight-overlay').getAttribute('data-open')).toBe('false')
  })

  it('compensates the tooltip position for scroll (scrollTop)', () => {
    mockSelection('selected text')
    render(<ReaderScreen {...defaultProps} />)
    const region = screen.getByRole('region')
    region.scrollTop = 500
    // range rect top=10, container rect top=0, scrollTop=500 → 10 - 0 + 500 - 12
    fireEvent.mouseUp(region)
    expect(screen.getByTestId('highlight-overlay').getAttribute('data-top')).toBe('498')
  })

  it('tracks page from scroll position', () => {
    render(<ReaderScreen {...defaultProps} />)
    const region = screen.getByRole('region')
    Object.defineProperty(region, 'scrollHeight', { value: 1000 })
    Object.defineProperty(region, 'clientHeight', { value: 500 })
    Object.defineProperty(region, 'scrollTop', { value: 250 })
    fireEvent.scroll(region)
    expect(onSetCurrentPage).toHaveBeenCalledWith(50)
  })

  it('derives the displayed page from backend page boundaries when provided (T2.3)', () => {
    render(
      <ReaderScreen
        {...defaultProps}
        paragraphs={['P1', 'P2', 'P3', 'P4', 'P5', 'P6']}
        pages={[1, 1, 2, 2, 3, 4]}
        book={{ ...mockBook, totalPages: 4 }}
      />,
    )
    const region = screen.getByRole('region')
    Object.defineProperty(region, 'scrollHeight', { value: 1000 })
    Object.defineProperty(region, 'clientHeight', { value: 500 })
    Object.defineProperty(region, 'scrollTop', { value: 250 })
    fireEvent.scroll(region)
    // visible paragraph = floor(0.5 * 6) = 3 → pages[3] = 2 (not ratio-based 50)
    expect(onSetCurrentPage).toHaveBeenCalledWith(2)
  })

  it('removes a bookmark from the bookmark list', () => {
    render(<ReaderScreen {...defaultProps} />)
    fireEvent.click(screen.getByTestId('bookmark-remove'))
    expect(onRemoveBookmark).toHaveBeenCalledWith('bm1')
  })

  it('navigates to a bookmark page and closes the drawer', () => {
    render(<ReaderScreen {...defaultProps} />)
    fireEvent.click(screen.getByTestId('bookmark-select'))
    expect(onGoToPage).toHaveBeenCalledWith(10)
    expect(screen.getByTestId('bookmark-list').getAttribute('data-open')).toBe('false')
  })

  it('removes a note from the notes panel', () => {
    render(<ReaderScreen {...defaultProps} />)
    fireEvent.click(screen.getByTestId('note-remove'))
    expect(onRemoveNote).toHaveBeenCalledWith('n1')
  })
})

describe('ReaderScreen table of contents (T2.3)', () => {
  const onGoToPage = vi.fn()
  const onSetCurrentPage = vi.fn()

  const chapters = [
    { title: 'Chapter 1', start_index: 0 },
    { title: 'Chapter 2', start_index: 3 },
  ]

  function renderReader(overrides: Record<string, unknown> = {}) {
    return render(
      <ReaderScreen
        book={{ title: 'Test Book', author: 'Author', currentPage: 1, totalPages: 2 }}
        paragraphs={['P1', 'P2', 'P3', 'P4']}
        pages={[1, 1, 1, 2]}
        chapters={chapters}
        bookmarks={[]}
        notes={[]}
        presets={[]}
        bookId="1"
        onGoToPage={onGoToPage}
        onSetCurrentPage={onSetCurrentPage}
        {...overrides}
      />,
    )
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
  })

  it('opens the TOC drawer from the toolbar and shows the active chapter', () => {
    renderReader({ book: { title: 'T', author: 'A', currentPage: 4, totalPages: 4 } })
    const tocButton = screen.getByTestId('toolbar-toc')
    expect(tocButton.getAttribute('disabled')).toBeNull()
    // Scroll deep into the book so the visible paragraph lands in chapter 2.
    const region = screen.getByRole('region')
    Object.defineProperty(region, 'scrollHeight', { value: 800 })
    Object.defineProperty(region, 'clientHeight', { value: 400 })
    Object.defineProperty(region, 'scrollTop', { value: 300 })
    fireEvent.scroll(region)
    fireEvent.click(screen.getByTestId('toolbar-toc'))
    const drawer = screen.getByTestId('toc-drawer')
    expect(drawer.getAttribute('data-open')).toBe('true')
    // visible paragraph 3 → chapter with start_index 3
    expect(drawer.getAttribute('data-active')).toBe('3')
  })

  it('jumps to a chapter start paragraph and closes the drawer', () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    try {
      renderReader()
      fireEvent.click(screen.getByTestId('toolbar-toc'))
      fireEvent.click(screen.getByTestId('toc-select'))
      expect(scrollIntoView).toHaveBeenCalled()
      expect(screen.getByTestId('toc-drawer').getAttribute('data-open')).toBe('false')
    } finally {
      delete (Element.prototype as any).scrollIntoView
    }
  })

  it('disables the TOC button when the book has no chapters', () => {
    renderReader({ chapters: [] })
    expect(screen.getByTestId('toolbar-toc').getAttribute('disabled')).toBe('')
  })

  it('tracks the current chapter from the visible paragraph index while scrolling', () => {
    const { container } = renderReader({
      book: { title: 'T', author: 'A', currentPage: 1, totalPages: 4 },
    })
    // Resume effect scrolls to page 1; now simulate scrolling into paragraph ≥3.
    const region = screen.getByRole('region')
    Object.defineProperty(region, 'scrollHeight', { value: 800 })
    Object.defineProperty(region, 'clientHeight', { value: 400 })
    Object.defineProperty(region, 'scrollTop', { value: 300 })
    fireEvent.scroll(region)
    // fraction = 300/400 = 0.75 → floor(0.75 * 4) = 3 → chapter at start_index 3
    expect(container.textContent).toContain('Chapter 2')
    expect(onSetCurrentPage).toHaveBeenCalledWith(2)
  })
})

describe('ReaderScreen anchored highlights', () => {
  const onUpdateNoteColor = vi.fn()
  const onRemoveNote = vi.fn()

  const anchoredNote: Note = {
    id: 'h1',
    page: 5,
    quote: 'Paragraph',
    color: '#f59e0b',
    createdAt: '',
    anchor: { paragraph_index: 0, start_offset: 0, end_offset: 9 },
  }

  const props = {
    ...{
      book: mockBook,
      paragraphs: ['Paragraph 1', 'Paragraph 2'],
      bookmarks: mockBookmarks,
      notes: [anchoredNote],
      presets: mockPresets,
      bookId: '1',
      onAddHighlight: vi.fn(),
      onAddNote: vi.fn(),
      onUpdateNoteColor,
      onRemoveNote,
      onGoToPage: vi.fn(),
      onSetCurrentPage: vi.fn(),
    },
  }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
  })

  it('restores persisted reader settings instead of writing the defaults over them', () => {
    // Regression: the persist effect also runs on mount, so with the defaults
    // as pre-hydration state it wrote `{theme:'day'}` over the stored settings
    // before hydration was applied — a chosen theme reverted on every reload.
    localStorage.setItem(
      'bayan_reader_settings',
      JSON.stringify({ theme: 'night', fontSize: 24, brightness: 80 }),
    )
    const setItem = vi.spyOn(Storage.prototype, 'setItem')

    render(<ReaderScreen {...props} />)

    // The pre-hydration defaults must never reach storage, and the stored value
    // must survive the mount intact.
    const writes = setItem.mock.calls.filter(([k]) => k === 'bayan_reader_settings')
    expect(writes.filter(([, v]) => String(v).includes('"day"'))).toEqual([])
    expect(JSON.parse(localStorage.getItem('bayan_reader_settings') ?? '{}')).toEqual({
      theme: 'night',
      fontSize: 24,
      brightness: 80,
    })
    setItem.mockRestore()
  })

  it('paints anchored notes as mark elements with the note color', () => {
    const { container } = render(<ReaderScreen {...props} />)
    const mark = container.querySelector('mark[data-note-id="h1"]')
    expect(mark).not.toBeNull()
    expect(mark!.textContent).toBe('Paragraph')
    expect((mark as HTMLElement).style.background).toBe('rgb(245, 158, 11)')
    expect(container.querySelector('[data-paragraph-index="0"]')?.textContent).toBe('Paragraph 1')
  })

  it('renders plain text when the HIGHLIGHTS flag is off', () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(false)
    const { container } = render(<ReaderScreen {...props} />)
    expect(container.querySelector('mark')).toBeNull()
    expect(container.querySelector('[data-paragraph-index="0"]')?.textContent).toContain('Paragraph 1')
  })

  it('opens the actions popover when a painted highlight is tapped', () => {
    const { container } = render(<ReaderScreen {...props} />)
    expect(screen.getByTestId('highlight-actions').getAttribute('data-open')).toBe('false')
    fireEvent.click(container.querySelector('mark[data-note-id="h1"]')!)
    const popover = screen.getByTestId('highlight-actions')
    expect(popover.getAttribute('data-open')).toBe('true')
    expect(popover.getAttribute('data-color')).toBe('#f59e0b')
  })

  it('closes the actions popover on surface tap without toggling chrome', () => {
    const { container } = render(<ReaderScreen {...props} />)
    fireEvent.click(container.querySelector('mark[data-note-id="h1"]')!)
    expect(screen.getByTestId('highlight-actions').getAttribute('data-open')).toBe('true')

    const toolbarBefore = screen.getByTestId('reader-toolbar').getAttribute('data-visible')
    fireEvent.click(screen.getByText('Test Book').closest('article')!)
    expect(screen.getByTestId('highlight-actions').getAttribute('data-open')).toBe('false')
    expect(screen.getByTestId('reader-toolbar').getAttribute('data-visible')).toBe(toolbarBefore)
  })

  it('recolors a painted highlight from the actions popover', () => {
    const { container } = render(<ReaderScreen {...props} />)
    fireEvent.click(container.querySelector('mark[data-note-id="h1"]')!)
    fireEvent.click(screen.getByTestId('actions-recolor'))
    expect(onUpdateNoteColor).toHaveBeenCalledWith('h1', '#22c55e')
    expect(screen.getByTestId('highlight-actions').getAttribute('data-open')).toBe('false')
  })

  it('deletes a painted highlight from the actions popover', () => {
    const { container } = render(<ReaderScreen {...props} />)
    fireEvent.click(container.querySelector('mark[data-note-id="h1"]')!)
    fireEvent.click(screen.getByTestId('actions-delete'))
    expect(onRemoveNote).toHaveBeenCalledWith('h1')
    expect(screen.getByTestId('highlight-actions').getAttribute('data-open')).toBe('false')
  })
})
describe('ReaderScreen windowed rendering (T2.4)', () => {
  const onSetCurrentPage = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
    virtuosoProbe.last = null
    virtuosoProbe.scrolledTo.length = 0
  })

  const largeParagraphs = Array.from({ length: 600 }, (_, i) => `Large paragraph ${i + 1}`)
  const largePages = largeParagraphs.map((_, i) => Math.floor(i / 60) + 1)
  const largeChapters = [
    { title: 'Chapter 1', start_index: 0 },
    { title: 'Chapter 2', start_index: 200 },
  ]
  const largeBook: BookMeta = { ...mockBook, currentPage: 1, totalPages: 10 }

  const windowedProps = {
    book: largeBook,
    paragraphs: largeParagraphs,
    pages: largePages,
    chapters: largeChapters,
    bookmarks: [] as Bookmark[],
    notes: [] as Note[],
    presets: mockPresets,
    bookId: '9',
    onSetCurrentPage,
  }

  it('renders small books inline without the virtualizer', () => {
    const { container } = render(
      <ReaderScreen
        book={mockBook}
        paragraphs={['Paragraph 1', 'Paragraph 2']}
        bookmarks={[]}
        notes={[]}
        presets={mockPresets}
      />,
    )
    expect(screen.queryByTestId('virtuoso-list')).toBeNull()
    expect(container.querySelector('[data-paragraph-index="0"]')?.textContent).toContain('Paragraph 1')
    expect(virtuosoProbe.last).toBeNull()
  })

  it('windows books above the threshold through Virtuoso', () => {
    render(<ReaderScreen {...windowedProps} />)
    expect(screen.getByTestId('virtuoso-list')).toBeTruthy()
    expect(screen.queryByText('Large paragraph 1')).toBeNull()
    expect(virtuosoProbe.last.totalCount).toBe(600)
    expect(virtuosoProbe.last.initialTopMostItemIndex).toBe(0)
    // Windowed rows keep the paragraph anchor used by jumps and notes.
    const row = virtuosoProbe.last.itemContent(350)
    render(row, { container: document.body })
    expect(document.querySelector('[data-paragraph-index="350"]')).toBeTruthy()
  })

  it('maps visible range changes to page and chapter while scrolling', () => {
    render(<ReaderScreen {...windowedProps} />)
    act(() => {
      virtuosoProbe.last.rangeChanged?.({ startIndex: 350 })
    })
    // pages[350] = floor(350 / 60) + 1 = 6
    expect(onSetCurrentPage).toHaveBeenLastCalledWith(6)
    expect(screen.getByText((c) => c.includes('Chapter 2'))).toBeTruthy()
  })

  it('clamps range-driven pages to the book total without backend boundaries', () => {
    render(
      <ReaderScreen
        {...windowedProps}
        pages={undefined}
        onSetCurrentPage={onSetCurrentPage}
      />,
    )
    act(() => {
      virtuosoProbe.last.rangeChanged?.({ startIndex: 599 })
    })
    expect(onSetCurrentPage).toHaveBeenLastCalledWith(10)
  })

  it('jumps through the virtualizer handle for chapter navigation', () => {
    render(<ReaderScreen {...windowedProps} />)
    fireEvent.click(screen.getByTestId('toolbar-toc'))
    expect(screen.getByTestId('toc-drawer').getAttribute('data-open')).toBe('true')
    fireEvent.click(screen.getByTestId('toc-select'))
    expect(virtuosoProbe.scrolledTo).toContainEqual({ index: 1, align: 'start' })
  })

  it('freezes the resume position per book via initialTopMostItemIndex', () => {
    render(<ReaderScreen {...windowedProps} book={{ ...largeBook, currentPage: 4 }} />)
    // hasBackendPages → first index of page 4 = 180 (pages[i] = floor(i/60)+1)
    expect(virtuosoProbe.last.initialTopMostItemIndex).toBe(180)
  })
})

/**
 * D7 (keyboard alternative for the selection actions) and D11 (tap vs. drag
 * disambiguation) at the component level.
 */
describe('ReaderScreen selection gestures (D7 keyboard, D11 tap vs drag)', () => {
  const props = {
    book: mockBook,
    paragraphs: ['Paragraph 1', 'Paragraph 2'],
    bookmarks: mockBookmarks,
    notes: mockNotes,
    presets: mockPresets,
    bookId: '1',
    onAddBookmark: vi.fn(),
    onRemoveBookmark: vi.fn(),
    onAddNote: vi.fn(),
    onAddHighlight: vi.fn(),
    onRemoveNote: vi.fn(),
    onGoToPage: vi.fn(),
    onSetCurrentPage: vi.fn(),
  }

  /**
   * A window selection modelled over a real Range. jsdom implements
   * Range.toString() but not Selection.toString(), and the reader needs both
   * real boundary nodes (for containment) and a usable string.
   */
  function mockRangeSelection(range: Range, text: string) {
    const removeAllRanges = vi.fn()
    vi.spyOn(window, 'getSelection').mockReturnValue({
      isCollapsed: range.collapsed,
      rangeCount: 1,
      toString: () => text,
      getRangeAt: () => range,
      removeAllRanges,
    } as unknown as Selection)
    return removeAllRanges
  }

  /** Range over a word's text node, with the rect stub the tooltip needs. */
  function rangeOverWord(wordEl: Element): Range {
    const range = document.createRange()
    range.setStart(wordEl.firstChild as Text, 0)
    range.setEnd(wordEl.firstChild as Text, (wordEl.textContent ?? '').length)
    Object.defineProperty(range, 'getBoundingClientRect', {
      value: () => ({ top: 10, left: 20, width: 100, height: 20, right: 120, bottom: 30 }),
    })
    return range
  }

  function firstWord(): Element {
    const paragraph = document.querySelector('[data-paragraph-index="0"]')!
    return paragraph.querySelector('[data-word-index="0"]')!
  }

  function overlayOpen(): boolean {
    return screen.getByTestId('highlight-overlay').getAttribute('data-open') === 'true'
  }

  it('D11: a tap on a word opens the translation popup, not the selection actions', () => {
    render(<ReaderScreen {...props} />)
    const word = firstWord()
    mockRangeSelection(rangeOverWord(word), 'Paragraph')

    // Press and release without travelling: a tap.
    fireEvent.mouseDown(word, { clientX: 100, clientY: 200 })
    fireEvent.mouseUp(word, { clientX: 100, clientY: 200 })

    // The tap consumed the event, so the surface handler never opened the
    // five selection actions.
    expect(overlayOpen()).toBe(false)
    const popup = screen.getByRole('tooltip')
    expect(popup.getAttribute('aria-label')).toBe('reader.translation_panel_title')
    expect(popup.textContent).toContain('Paragraph')
  })

  it('D11: a one-word drag opens the selection actions instead of the translation popup', () => {
    render(<ReaderScreen {...props} />)
    const word = firstWord()
    mockRangeSelection(rangeOverWord(word), 'Paragraph')

    // Same live selection, but the pointer travelled 40px before release.
    fireEvent.mouseDown(word, { clientX: 100, clientY: 200 })
    fireEvent.mouseUp(word, { clientX: 140, clientY: 200 })

    expect(overlayOpen()).toBe(true)
    // The tap path must not have run.
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('D11: a drag smaller than the tap tolerance is still a tap', () => {
    render(<ReaderScreen {...props} />)
    const word = firstWord()
    mockRangeSelection(rangeOverWord(word), 'Paragraph')

    fireEvent.mouseDown(word, { clientX: 100, clientY: 200 })
    fireEvent.mouseUp(word, { clientX: 102, clientY: 203 })

    expect(overlayOpen()).toBe(false)
    expect(screen.getByRole('tooltip')).toBeTruthy()
  })

  // A real pointer press-release is always followed by a `click` on the same
  // element. That click used to be handled as a tap on empty surface, which
  // consumed the layer the gesture had just opened — so with a real mouse the
  // five actions appeared for one frame and vanished, and a word tap's
  // translation popup never appeared at all.
  it('D11: the click that follows a drag does not dismiss the selection actions', () => {
    render(<ReaderScreen {...props} />)
    const word = firstWord()
    mockRangeSelection(rangeOverWord(word), 'Paragraph')

    fireEvent.mouseDown(word, { clientX: 100, clientY: 200 })
    fireEvent.mouseUp(word, { clientX: 140, clientY: 200 })
    expect(overlayOpen()).toBe(true)

    fireEvent.click(screen.getByRole('region', { name: 'reader.content_area' }))

    expect(overlayOpen()).toBe(true)
    expect(screen.getByTestId('highlight-overlay').getAttribute('data-open')).toBe('true')
  })

  it('D11: the click that follows a word tap does not dismiss the translation popup', () => {
    render(<ReaderScreen {...props} />)
    const word = firstWord()
    mockRangeSelection(rangeOverWord(word), 'Paragraph')

    fireEvent.mouseDown(word, { clientX: 100, clientY: 200 })
    fireEvent.mouseUp(word, { clientX: 100, clientY: 200 })
    expect(screen.getByRole('tooltip')).toBeTruthy()

    fireEvent.click(screen.getByRole('region', { name: 'reader.content_area' }))

    expect(screen.getByRole('tooltip')).toBeTruthy()
  })

  it('D11: a plain tap still toggles the immersive chrome', () => {
    render(<ReaderScreen {...props} />)
    const surface = screen.getByRole('region', { name: 'reader.content_area' })
    const collapsed = { isCollapsed: true, rangeCount: 0, toString: () => '' }
    ;(window.getSelection as unknown as ReturnType<typeof vi.fn>).mockReturnValue(collapsed)

    const before = screen.getByTestId('reader-toolbar').getAttribute('data-visible')

    fireEvent.mouseDown(surface, { clientX: 10, clientY: 10 })
    fireEvent.mouseUp(surface, { clientX: 10, clientY: 10 })
    fireEvent.click(surface)

    // No layer is open, so the trailing click is a real tap: it must still
    // reach the chrome toggle rather than being swallowed by the guard.
    const after = screen.getByTestId('reader-toolbar').getAttribute('data-visible')
    expect(after).not.toBe(before)
  })

  it('D7: a keyboard-built selection opens the five selection actions', () => {
    render(<ReaderScreen {...props} />)
    const region = screen.getByRole('region')
    mockRangeSelection(rangeOverWord(firstWord()), 'Paragraph')

    // Shift+Arrow builds a selection and fires no mouseup/touchend at all.
    expect(overlayOpen()).toBe(false)
    fireEvent.keyUp(region, { key: 'ArrowDown', shiftKey: true })

    expect(overlayOpen()).toBe(true)
    fireEvent.click(screen.getByTestId('overlay-highlight'))
    expect(props.onAddHighlight).toHaveBeenCalledWith('Paragraph', expect.anything())
  })

  it('D7: the keyboard path anchors the highlight like the pointer path', () => {
    render(<ReaderScreen {...props} />)
    const region = screen.getByRole('region')
    mockRangeSelection(rangeOverWord(firstWord()), 'Paragraph')

    fireEvent.keyUp(region, { key: 'ArrowRight', shiftKey: true })
    fireEvent.click(screen.getByTestId('overlay-highlight'))

    expect(props.onAddHighlight).toHaveBeenCalledWith('Paragraph', {
      paragraph_index: 0,
      start_offset: 0,
      end_offset: 9,
    })
  })

  it('D7: Escape dismisses the selection actions and clears the selection', () => {
    render(<ReaderScreen {...props} />)
    const region = screen.getByRole('region')
    const removeAllRanges = mockRangeSelection(rangeOverWord(firstWord()), 'Paragraph')

    fireEvent.keyUp(region, { key: 'ArrowDown', shiftKey: true })
    expect(overlayOpen()).toBe(true)

    fireEvent.keyUp(region, { key: 'Escape' })
    expect(overlayOpen()).toBe(false)
    expect(removeAllRanges).toHaveBeenCalled()
  })

  it('D7: arrow keys with no selection do not open the selection actions', () => {
    render(<ReaderScreen {...props} />)
    const region = screen.getByRole('region')
    const collapsed = document.createRange()
    collapsed.setStart(firstWord().firstChild as Text, 0)
    collapsed.collapse(true)
    mockRangeSelection(collapsed, '')

    fireEvent.keyUp(region, { key: 'ArrowDown' })
    expect(overlayOpen()).toBe(false)
  })

  it('D7: keys pressed on a focused child do not re-run the selection handler', () => {
    render(<ReaderScreen {...props} />)
    const word = firstWord()
    mockRangeSelection(rangeOverWord(word), 'Paragraph')

    // The event bubbles from the word to the region; the guard must reject it.
    fireEvent.keyUp(word, { key: 'ArrowDown', shiftKey: true })
    expect(overlayOpen()).toBe(false)
  })
})
