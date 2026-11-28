import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    span: ({ children, ...props }: any) => <span {...props}>{children}</span>,
    button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  },
  fadeUp: {},
  spring: {},
}))

vi.mock('@/lib/motion', () => ({
  fadeUp: {},
  spring: {},
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) =>
      ({
        'bayan.empty_state_title': 'Start a conversation',
        'bayan.empty_state_desc': 'Ask me anything about books!',
      })[key] || key,
    language: 'ar',
    direction: 'rtl',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

import { EmptyState } from '@/components/ui/empty-state'

describe('EmptyState', () => {
  it('renders title and message', () => {
    render(<EmptyState title="No results" message="Try a different search" />)
    expect(screen.getByText('No results')).toBeTruthy()
    expect(screen.getByText('Try a different search')).toBeTruthy()
  })

  it('renders with action', () => {
    render(<EmptyState title="Empty" message="No items" action={<button>Add</button>} />)
    expect(screen.getByText('Add')).toBeTruthy()
  })

  it('renders no-results variant', () => {
    const { container } = render(<EmptyState title="Test" message="Test" variant="no-results" />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders empty-library variant', () => {
    const { container } = render(<EmptyState title="Test" message="Test" variant="empty-library" />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders offline variant', () => {
    const { container } = render(<EmptyState title="Test" message="Test" variant="offline" />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders custom title and description', () => {
    render(<EmptyState title="Custom" description="Custom desc" />)
    expect(screen.getByText('Custom')).toBeInTheDocument()
    expect(screen.getByText('Custom desc')).toBeInTheDocument()
  })

  it('renders action button when label and handler provided', () => {
    render(<EmptyState actionLabel="Get started" onAction={() => {}} />)
    expect(screen.getByRole('button', { name: 'Get started' })).toBeInTheDocument()
  })

  it('calls onAction when button clicked', async () => {
    const user = userEvent.setup()
    const onAction = vi.fn()
    render(<EmptyState actionLabel="Go" onAction={onAction} />)
    await user.click(screen.getByRole('button'))
    expect(onAction).toHaveBeenCalledOnce()
  })

  it('renders prompts when provided', () => {
    const prompts = [{ label: 'What should I read?', onSelect: vi.fn() }, { label: 'Recommend a book', onSelect: vi.fn() }]
    render(<EmptyState variant="prompts" prompts={prompts} />)
    expect(screen.getByText('What should I read?')).toBeInTheDocument()
    expect(screen.getByText('Recommend a book')).toBeInTheDocument()
  })

  it('calls onSelectPrompt when prompt clicked', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<EmptyState variant="prompts" prompts={[{ label: 'Hello', onSelect }]} />)
    await user.click(screen.getByText('Hello'))
    expect(onSelect).toHaveBeenCalledWith('Hello')
  })

  it('renders custom icon', () => {
    render(<EmptyState icon={<span data-testid="custom-icon">*</span>} />)
    expect(screen.getByTestId('custom-icon')).toBeInTheDocument()
  })
})