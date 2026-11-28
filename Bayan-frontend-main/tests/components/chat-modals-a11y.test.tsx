import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { RenameConversationModal } from '@/components/bayan/premium/rename-conversation-modal'
import { ConfirmDialog } from '@/components/bayan/premium/confirm-dialog'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (k: string) => k,
    direction: 'ltr',
    language: 'en',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

function tabbables(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('input, button, [tabindex]:not([tabindex="-1"])'),
  ).filter((el) => el.offsetWidth !== undefined && !el.hasAttribute('disabled'))
}

describe('Phase 6 D4-chat: chat modal dialog semantics', () => {
  it('exposes the rename modal as a modal dialog with an accessible name', () => {
    render(<RenameConversationModal initialTitle="Old" onRename={vi.fn()} onClose={vi.fn()} />)
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleName('bayan.rename_conversation')
  })

  it('moves focus into the rename modal on mount', async () => {
    render(<RenameConversationModal initialTitle="Old" onRename={vi.fn()} onClose={vi.fn()} />)
    // The move is deferred to the next frame (see use-focus-trap): a surface
    // that animates in is still hidden in the frame its state flips.
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('textbox')))
  })

  it('keeps Shift+Tab on the first control inside the rename modal', () => {
    render(<RenameConversationModal initialTitle="Old" onRename={vi.fn()} onClose={vi.fn()} />)
    const input = screen.getByRole('textbox')
    input.focus()
    const controls = tabbables()
    const last = controls[controls.length - 1]
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab', shiftKey: true })
    // From the first control, Shift+Tab must wrap to the last control rather
    // than escaping to the page behind the modal.
    expect(document.activeElement).toBe(last)
  })

  it('wraps Tab from the last control back to the first control', () => {
    render(<RenameConversationModal initialTitle="Old" onRename={vi.fn()} onClose={vi.fn()} />)
    const controls = tabbables()
    const last = controls[controls.length - 1]
    last.focus()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab' })
    expect(document.activeElement).toBe(controls[0])
  })

  it('closes the rename modal on Escape', () => {
    const onClose = vi.fn()
    render(<RenameConversationModal initialTitle="Old" onRename={vi.fn()} onClose={onClose} />)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('does not render a focusable element inside an aria-hidden ancestor', () => {
    render(<RenameConversationModal initialTitle="Old" onRename={vi.fn()} onClose={vi.fn()} />)
    // The earlier fix put aria-hidden on the dismissing overlay, which wrapped
    // the focusable dialog and failed axe rule "aria-hidden-focus".
    const input = screen.getByRole('textbox')
    let node: HTMLElement | null = input
    while (node) {
      expect(node.getAttribute('aria-hidden')).not.toBe('true')
      node = node.parentElement
    }
  })

  it('restores focus to the trigger when the rename modal unmounts', () => {
    const trigger = document.createElement('button')
    document.body.appendChild(trigger)
    trigger.focus()
    const { unmount } = render(
      <RenameConversationModal initialTitle="Old" onRename={vi.fn()} onClose={vi.fn()} />,
    )
    unmount()
    expect(document.activeElement).toBe(trigger)
    trigger.remove()
  })

  it('exposes the confirm dialog as a modal dialog named by its message', () => {
    render(<ConfirmDialog message="Delete this chat?" onConfirm={vi.fn()} onClose={vi.fn()} />)
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleName('Delete this chat?')
  })

  it('confirms and closes the confirm dialog from the confirm button', () => {
    const onConfirm = vi.fn()
    const onClose = vi.fn()
    render(<ConfirmDialog message="Delete this chat?" onConfirm={onConfirm} onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: 'common.confirm' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('closes the confirm dialog on Escape without confirming', () => {
    const onConfirm = vi.fn()
    const onClose = vi.fn()
    render(<ConfirmDialog message="Delete this chat?" onConfirm={onConfirm} onClose={onClose} />)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })
})