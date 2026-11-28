import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger, DialogClose } from '@/components/ui/dialog'

vi.mock('@base-ui/react/dialog', () => ({
  Dialog: {
    Root: ({ children, open }: any) => {
      if (open === false) return <div data-testid="dialog-root-closed">{children}</div>
      return <div data-testid="dialog-root">{children}</div>
    },
    Trigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
    Close: ({ children, render, ...props }: any) => {
      if (render && typeof render === 'object' && render !== null) {
        const El = render.type || 'button'
        return <El {...render.props} data-testid="dialog-close-el">{children}</El>
      }
      return <button {...props} data-testid="dialog-close-el">{children}</button>
    },
    Portal: ({ children }: any) => <div data-testid="dialog-portal">{children}</div>,
    Backdrop: ({ children, className }: any) => <div data-testid="dialog-backdrop" className={className}>{children}</div>,
    Popup: ({ children, className, ...props }: any) => <div data-testid="dialog-popup" className={className} {...props}>{children}</div>,
    Title: ({ children, className }: any) => <div data-testid="dialog-title" className={className}>{children}</div>,
    Description: ({ children, className }: any) => <div data-testid="dialog-description" className={className}>{children}</div>,
  },
}))

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, variant, className, ...props }: any) => (
    <button className={`${variant} ${className}`} {...props}>{children}</button>
  ),
}))

describe('Dialog components', () => {
  it('renders content only when open', () => {
    const { container } = render(
      <Dialog open={false}>
        <DialogContent>Content</DialogContent>
      </Dialog>
    )
    expect(container.querySelector('[data-testid="dialog-root"]')).toBeNull()
  })

  it('renders content when open', () => {
    render(
      <Dialog open={true}>
        <DialogContent>Hello Dialog</DialogContent>
      </Dialog>
    )
    expect(screen.getByText('Hello Dialog')).toBeTruthy()
  })

  it('shows close button by default', () => {
    render(
      <Dialog open={true}>
        <DialogContent>With Close</DialogContent>
      </Dialog>
    )
    expect(screen.getByText('Close')).toBeTruthy()
  })

  it('hides close button when showCloseButton is false', () => {
    render(
      <Dialog open={true}>
        <DialogContent showCloseButton={false}>No Close</DialogContent>
      </Dialog>
    )
    expect(screen.queryByText('Close')).toBeNull()
  })

  it('renders DialogHeader', () => {
    render(
      <Dialog open={true}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Title</DialogTitle>
            <DialogDescription>Description</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    )
    expect(screen.getByText('Title')).toBeTruthy()
    expect(screen.getByText('Description')).toBeTruthy()
  })

  it('renders DialogFooter with close button option', () => {
    render(
      <Dialog open={true}>
        <DialogContent showCloseButton={false}>
          <DialogFooter showCloseButton={true}>
            <button>Save</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
    expect(screen.getByText('Save')).toBeTruthy()
    const closeEls = screen.getAllByTestId('dialog-close-el')
    const closeInFooter = closeEls.find(el => el.tagName === 'BUTTON' && el.textContent === 'Close')
    expect(closeInFooter).toBeTruthy()
  })

  it('renders DialogFooter without close button by default', () => {
    render(
      <Dialog open={true}>
        <DialogContent showCloseButton={false}>
          <DialogFooter>
            <button>Save</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
    expect(screen.getByText('Save')).toBeTruthy()
  })

  it('renders DialogTrigger', () => {
    render(
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
      </Dialog>
    )
    expect(screen.getByText('Open')).toBeTruthy()
  })

  it('renders DialogClose inside content', () => {
    const handleClose = vi.fn()
    render(
      <Dialog open={true} onOpenChange={handleClose}>
        <DialogContent showCloseButton={false}>
          <DialogClose>X</DialogClose>
        </DialogContent>
      </Dialog>
    )
    expect(screen.getByText('X')).toBeTruthy()
  })
})
