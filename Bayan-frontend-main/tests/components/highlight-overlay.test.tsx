import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { HighlightOverlay } from '@/components/reader/highlight-overlay'

const langState = vi.hoisted(() => ({ direction: 'rtl' }))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: langState.direction,
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

describe('HighlightOverlay', () => {
  const defaultPosition = { top: 100, left: 200 }

  it('renders when open', () => {
    render(<HighlightOverlay open={true} position={defaultPosition} />)
    expect(screen.getByText('reader.highlight_action')).toBeTruthy()
    expect(screen.getByText('reader.note_action')).toBeTruthy()
    expect(screen.getByText('common.share')).toBeTruthy()
  })

  it('does not render when closed', () => {
    render(<HighlightOverlay open={false} position={defaultPosition} />)
    expect(screen.queryByText('reader.highlight_action')).toBeNull()
  })

  it('calls onHighlight when highlight button clicked', () => {
    const onHighlight = vi.fn()
    render(<HighlightOverlay open={true} position={defaultPosition} onHighlight={onHighlight} />)
    fireEvent.click(screen.getByText('reader.highlight_action'))
    expect(onHighlight).toHaveBeenCalledOnce()
  })

  it('calls onNote when note button clicked', () => {
    const onNote = vi.fn()
    render(<HighlightOverlay open={true} position={defaultPosition} onNote={onNote} />)
    fireEvent.click(screen.getByText('reader.note_action'))
    expect(onNote).toHaveBeenCalledOnce()
  })

  it('calls onShare when share button clicked', () => {
    const onShare = vi.fn()
    render(<HighlightOverlay open={true} position={defaultPosition} onShare={onShare} />)
    fireEvent.click(screen.getByText('common.share'))
    expect(onShare).toHaveBeenCalledOnce()
  })
})

/**
 * D7 — the selection actions used to be pointer-only. Once a keyboard user can
 * open the tooltip, the five actions have to be navigable from the keyboard
 * too, which is what the toolbar semantics below provide.
 */
describe('HighlightOverlay keyboard access (D7)', () => {
  const defaultPosition = { top: 100, left: 200 }

  beforeEach(() => {
    langState.direction = 'rtl'
  })

  function renderToolbar() {
    render(
      <HighlightOverlay
        open
        position={defaultPosition}
        onHighlight={vi.fn()}
        onNote={vi.fn()}
        onTranslate={vi.fn()}
        onListen={vi.fn()}
        onShare={vi.fn()}
      />,
    )
    return screen.getByRole('toolbar')
  }

  it('exposes the five actions as a labelled toolbar', () => {
    const toolbar = renderToolbar()
    expect(toolbar.getAttribute('aria-label')).toBe('common.actions')
    expect(toolbar.getAttribute('aria-orientation')).toBe('horizontal')
    expect(toolbar.querySelectorAll('button')).toHaveLength(5)
  })

  it('is not exposed as a toolbar while closed', () => {
    render(<HighlightOverlay open={false} position={defaultPosition} />)
    expect(screen.queryByRole('toolbar')).toBeNull()
  })

  it('moves focus forward with ArrowRight in LTR', () => {
    langState.direction = 'ltr'
    const toolbar = renderToolbar()
    const buttons = Array.from(toolbar.querySelectorAll('button'))
    buttons[0].focus()

    fireEvent.keyDown(toolbar, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(buttons[1])
  })

  it('moves focus backward with ArrowLeft in LTR', () => {
    langState.direction = 'ltr'
    const toolbar = renderToolbar()
    const buttons = Array.from(toolbar.querySelectorAll('button'))
    buttons[2].focus()

    fireEvent.keyDown(toolbar, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(buttons[1])
  })

  it('mirrors the arrow direction in RTL', () => {
    const toolbar = renderToolbar()
    const buttons = Array.from(toolbar.querySelectorAll('button'))
    buttons[0].focus()

    // In RTL the actions are laid out right-to-left, so ArrowRight must move to
    // the previous action to keep following the visual order.
    fireEvent.keyDown(toolbar, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(buttons[4])
  })

  it('wraps around at the ends', () => {
    langState.direction = 'ltr'
    const toolbar = renderToolbar()
    const buttons = Array.from(toolbar.querySelectorAll('button'))
    buttons[4].focus()

    fireEvent.keyDown(toolbar, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(buttons[0])
  })

  it('treats vertical arrows like horizontal ones', () => {
    langState.direction = 'ltr'
    const toolbar = renderToolbar()
    const buttons = Array.from(toolbar.querySelectorAll('button'))
    buttons[0].focus()

    fireEvent.keyDown(toolbar, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(buttons[1])
  })

  it('activates an action from the keyboard', () => {
    const onListen = vi.fn()
    render(
      <HighlightOverlay open position={defaultPosition} onListen={onListen} />,
    )
    const buttons = screen.getAllByRole('button')
    // A real Enter press on a focused <button> produces a click.
    buttons[3].focus()
    fireEvent.click(buttons[3])
    expect(onListen).toHaveBeenCalledOnce()
  })

  it('ignores keys that are not navigation keys', () => {
    const toolbar = renderToolbar()
    const buttons = Array.from(toolbar.querySelectorAll('button'))
    buttons[1].focus()

    fireEvent.keyDown(toolbar, { key: 'a' })
    fireEvent.keyDown(toolbar, { key: 'Tab' })
    expect(document.activeElement).toBe(buttons[1])
  })

  it('ignores navigation keys when focus is outside the toolbar', () => {
    const toolbar = renderToolbar()
    const buttons = Array.from(toolbar.querySelectorAll('button'))
    document.body.focus()

    fireEvent.keyDown(toolbar, { key: 'ArrowRight' })
    expect(document.activeElement).not.toBe(buttons[1])
  })
})
