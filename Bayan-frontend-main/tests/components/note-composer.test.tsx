import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { NoteComposer } from '@/components/reader/note-composer'

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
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

describe('NoteComposer', () => {
  const position = { top: 40, left: 120 }

  it('renders nothing when closed', () => {
    render(<NoteComposer open={false} position={position} />)
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('renders a labelled textarea anchored at the given position when open', () => {
    render(<NoteComposer open={true} position={position} />)
    const textarea = screen.getByRole('textbox')
    expect(textarea.getAttribute('aria-label')).toBe('reader.note_action')
    expect(textarea.getAttribute('placeholder')).toBe('reader.note_placeholder')

    const wrapper = screen.getByRole('textbox').closest('[style]') as HTMLElement
    expect(wrapper.style.top).toBe('40px')
    expect(wrapper.style.left).toBe('120px')
  })

  it('saves the trimmed note text', () => {
    const onSave = vi.fn()
    render(<NoteComposer open={true} position={position} onSave={onSave} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '  ملاحظتي  ' } })
    fireEvent.click(screen.getByText('common.save'))
    expect(onSave).toHaveBeenCalledWith('ملاحظتي')
  })

  it('cancel does not call onSave', () => {
    const onSave = vi.fn()
    const onCancel = vi.fn()
    render(<NoteComposer open={true} position={position} onSave={onSave} onCancel={onCancel} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'draft' } })
    fireEvent.click(screen.getByText('common.cancel'))
    expect(onSave).not.toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('clears the draft each time it reopens', () => {
    const { rerender } = render(<NoteComposer open={false} position={position} />)
    rerender(<NoteComposer open={true} position={position} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'draft' } })
    rerender(<NoteComposer open={false} position={position} />)
    rerender(<NoteComposer open={true} position={position} />)
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('')
  })

  it('stops propagation so surface taps do not close it', () => {
    const onSurfaceClick = vi.fn()
    render(
      <div onClick={onSurfaceClick}>
        <NoteComposer open={true} position={position} />
      </div>,
    )
    const wrapper = screen.getByRole('textbox').closest('[style]') as HTMLElement
    fireEvent.click(wrapper)
    expect(onSurfaceClick).not.toHaveBeenCalled()
    fireEvent.mouseUp(wrapper)
    expect(onSurfaceClick).not.toHaveBeenCalled()
  })

  it('saves with Cmd/Ctrl+Enter and cancels with Escape', () => {
    const onSave = vi.fn()
    const onCancel = vi.fn()
    render(<NoteComposer open={true} position={position} onSave={onSave} onCancel={onCancel} />)
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' })
    expect(onCancel).toHaveBeenCalledOnce()
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'note' } })
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', metaKey: true })
    expect(onSave).toHaveBeenCalledWith('note')
  })
})
