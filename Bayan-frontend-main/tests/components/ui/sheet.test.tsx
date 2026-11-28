import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from '@/components/ui/sheet'

vi.mock('@base-ui/react/dialog', () => ({
  Dialog: {
    Root: ({ children }: any) => <div data-testid="sheet-root">{children}</div>,
    Trigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
    Close: ({ children, ...props }: any) => (
      <button {...props} data-testid="sheet-close">{children}</button>
    ),
    Portal: ({ children }: any) => <div data-testid="sheet-portal">{children}</div>,
    Backdrop: ({ children, className }: any) => (
      <div data-testid="sheet-backdrop" className={className}>{children}</div>
    ),
    Popup: ({ children, className, ...props }: any) => (
      <div data-testid="sheet-popup" className={className} {...props}>{children}</div>
    ),
    Title: ({ children }: any) => <div data-testid="sheet-title">{children}</div>,
    Description: ({ children }: any) => <div data-testid="sheet-description">{children}</div>,
  },
}))

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, variant, className, ...props }: any) => (
    <button className={`${variant} ${className}`} {...props}>{children}</button>
  ),
}))

describe('Sheet', () => {
  it('renders content with a close button inside the popup', () => {
    render(
      <Sheet open>
        <SheetContent>Hello Sheet</SheetContent>
      </Sheet>,
    )
    expect(screen.getByText('Hello Sheet')).toBeInTheDocument()
    expect(screen.getByTestId('sheet-portal')).toBeInTheDocument()
    expect(screen.getByTestId('sheet-backdrop')).toBeInTheDocument()
    expect(screen.getByTestId('sheet-close')).toBeInTheDocument()
  })

  it('defaults to the right side', () => {
    render(
      <Sheet open>
        <SheetContent>Side</SheetContent>
      </Sheet>,
    )
    const popup = screen.getByTestId('sheet-popup')
    expect(popup.getAttribute('data-side')).toBe('right')
  })

  it('honors the side prop', () => {
    render(
      <Sheet open>
        <SheetContent side="left">Side</SheetContent>
      </Sheet>,
    )
    expect(screen.getByTestId('sheet-popup').getAttribute('data-side')).toBe('left')
  })

  it('omits the close button when showCloseButton is false', () => {
    render(
      <Sheet open>
        <SheetContent showCloseButton={false}>No Close</SheetContent>
      </Sheet>,
    )
    expect(screen.queryByTestId('sheet-close')).not.toBeInTheDocument()
  })

  it('renders header, footer, title and description', () => {
    render(
      <Sheet open>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>T</SheetTitle>
            <SheetDescription>D</SheetDescription>
          </SheetHeader>
          <SheetFooter>
            <span>F</span>
          </SheetFooter>
        </SheetContent>
      </Sheet>,
    )
    expect(screen.getByTestId('sheet-title')).toHaveTextContent('T')
    expect(screen.getByTestId('sheet-description')).toHaveTextContent('D')
    expect(screen.getByText('F')).toBeInTheDocument()
  })

  it('renders a trigger', () => {
    render(
      <Sheet>
        <SheetTrigger>Open</SheetTrigger>
      </Sheet>,
    )
    expect(screen.getByText('Open')).toBeInTheDocument()
  })
})