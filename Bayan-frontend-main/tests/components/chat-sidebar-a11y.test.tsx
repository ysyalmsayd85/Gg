import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { PremiumSidebar } from '@/components/bayan/premium/sidebar'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (k: string) => k,
    direction: 'ltr',
    language: 'en',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/lib/hooks/use-subscription', () => ({
  useSubscription: () => ({ tier: 'free' }),
}))

const noop = () => {}

function renderSidebar(open: boolean, onClose = noop) {
  return render(
    <PremiumSidebar
      open={open}
      onClose={onClose}
      onNewChat={noop}
      conversations={[]}
      userName="Test"
      userEmail="test@example.com"
    />,
  )
}

describe('Phase 6 D4-chat: conversation drawer semantics', () => {
  it('exposes the open drawer as a named modal dialog', () => {
    renderSidebar(true)
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleName('bayan.conversations')
  })

  it('removes the closed drawer from the accessibility tree and the tab order', () => {
    renderSidebar(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('does not focus a control inside the closed drawer', () => {
    renderSidebar(false)
    // The closed drawer is translated off-canvas but its buttons stayed
    // focusable, so keyboard users tabbed into an invisible sidebar.
    const newChat = screen.queryByRole('button', { name: /new_chat/ })
    if (newChat) {
      newChat.focus()
      expect(document.activeElement).not.toBe(newChat)
    }
  })

  it('moves focus into the drawer when it opens', async () => {
    const { rerender } = renderSidebar(false)
    rerender(
      <PremiumSidebar
        open
        onClose={noop}
        onNewChat={noop}
        conversations={[]}
        userName="Test"
        userEmail="test@example.com"
      />,
    )
    const dialog = screen.getByRole('dialog')
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))
  })

  it('closes the drawer on Escape', () => {
    const onClose = vi.fn()
    renderSidebar(true, onClose)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
  })
})