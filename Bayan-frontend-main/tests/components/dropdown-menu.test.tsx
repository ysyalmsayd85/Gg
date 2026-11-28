import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuCheckboxItem, DropdownMenuRadioGroup, DropdownMenuRadioItem,
  DropdownMenuGroup, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent,
  DropdownMenuShortcut,
} from '@/components/ui/dropdown-menu'

vi.mock('@base-ui/react/menu', () => ({
  Menu: {
    Root: ({ children, ...props }: any) => <div data-testid="menu-root" {...props}>{children}</div>,
    Trigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
    Portal: ({ children }: any) => <div data-testid="menu-portal">{children}</div>,
    Positioner: ({ children, className }: any) =>
      <div data-testid="menu-positioner" className={className}>{children}</div>,
    Popup: ({ children, className, ...props }: any) =>
      <div data-testid="menu-popup" className={className} {...props}>{children}</div>,
    Group: ({ children, ...props }: any) => <div data-testid="menu-group" {...props}>{children}</div>,
    GroupLabel: ({ children, className, ...props }: any) =>
      <div data-testid="menu-label" className={className} {...props}>{children}</div>,
    Item: ({ children, className, ...props }: any) =>
      <div data-testid="menu-item" className={className} {...props} role="menuitem">{children}</div>,
    CheckboxItem: ({ children, className, checked, ...props }: any) =>
      <div data-testid="menu-checkbox-item" className={className} {...props}>{children}{checked ? '✓' : ''}</div>,
    CheckboxItemIndicator: ({ children }: any) => <span>{children}</span>,
    RadioGroup: ({ children, ...props }: any) => <div data-testid="menu-radio-group" {...props}>{children}</div>,
    RadioItem: ({ children, className, ...props }: any) =>
      <div data-testid="menu-radio-item" className={className} {...props}>{children}</div>,
    RadioItemIndicator: ({ children }: any) => <span>{children}</span>,
    Separator: ({ className }: any) => <div data-testid="menu-separator" className={className} />,
    SubmenuRoot: ({ children, ...props }: any) => <div data-testid="menu-sub" {...props}>{children}</div>,
    SubmenuTrigger: ({ children, className, ...props }: any) =>
      <div data-testid="menu-sub-trigger" className={className} {...props}>{children}</div>,
  },
}))

describe('DropdownMenu', () => {
  it('renders DropdownMenu with trigger', () => {
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item 1</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    expect(screen.getByText('Menu')).toBeTruthy()
  })

  it('renders menu items', () => {
    render(
      <DropdownMenu open={true}>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Item 1</DropdownMenuItem>
          <DropdownMenuItem>Item 2</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    expect(screen.getByText('Item 1')).toBeTruthy()
    expect(screen.getByText('Item 2')).toBeTruthy()
  })

  it('renders label and separator', () => {
    render(
      <DropdownMenu open={true}>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>Section</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem>Item</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    expect(screen.getByText('Section')).toBeTruthy()
  })

  it('renders checkbox items', () => {
    render(
      <DropdownMenu open={true}>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem checked={true}>Checked</DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem checked={false}>Unchecked</DropdownMenuCheckboxItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    const items = screen.getAllByTestId('menu-checkbox-item')
    expect(items).toHaveLength(2)
    expect(items[0].textContent).toContain('Checked')
    expect(items[1].textContent).toContain('Unchecked')
  })

  it('renders radio group with radio items', () => {
    render(
      <DropdownMenu open={true}>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup value="a">
            <DropdownMenuRadioItem value="a">Option A</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="b">Option B</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    expect(screen.getByText('Option A')).toBeTruthy()
    expect(screen.getByText('Option B')).toBeTruthy()
  })

  it('renders group', () => {
    render(
      <DropdownMenu open={true}>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuGroup>
            <DropdownMenuItem>Group Item</DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    expect(screen.getByText('Group Item')).toBeTruthy()
  })

  it('renders submenu with trigger and content', () => {
    render(
      <DropdownMenu open={true}>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem>Sub Item</DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    expect(screen.getByText('More')).toBeTruthy()
    expect(screen.getByText('Sub Item')).toBeTruthy()
  })

  it('renders shortcut', () => {
    render(
      <DropdownMenu open={true}>
        <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>
            Copy
            <DropdownMenuShortcut>⌘C</DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    expect(screen.getByText('Copy')).toBeTruthy()
    expect(screen.getByText('⌘C')).toBeTruthy()
  })
})
