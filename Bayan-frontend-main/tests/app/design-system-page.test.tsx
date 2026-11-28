import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    direction: 'rtl',
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/components/ui/button', () => ({ Button: ({ children }: any) => <button>{children}</button> }))
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }))
vi.mock('@/components/ui/card', () => ({ Card: ({ children }: any) => <div>{children}</div>, CardTitle: ({ children }: any) => <div>{children}</div>, CardDescription: ({ children }: any) => <div>{children}</div> }))
vi.mock('@/components/ui/skeleton', () => ({ Skeleton: () => <div>Skeleton</div> }))
vi.mock('@/components/bayan/loading-spinner', () => ({
  LoadingSpinner: ({ size, label }: any) => <div data-testid={`spinner-${size}`}>{label}</div>,
}))
vi.mock('@/components/ui/empty-state', () => ({ EmptyState: ({ actionLabel, onAction }: any) => <div><button onClick={onAction}>{actionLabel}</button></div> }))
vi.mock('@/components/ui/error-state', () => ({ ErrorState: ({ onRetry }: any) => <div><button onClick={onRetry}>Retry</button></div> }))

import { default as DesignSystemPage } from '@/app/design-system/page.client'

describe('DesignSystemPage', () => {
  it('renders the design system showcase', () => {
    render(<DesignSystemPage />)
    expect(screen.getByText('design_system.buttons_title')).toBeTruthy()
    expect(screen.getByText('design_system.inputs_title')).toBeTruthy()
    expect(screen.getByText('design_system.cards_title')).toBeTruthy()
    expect(screen.getByText('design_system.skeleton_title')).toBeTruthy()
    expect(screen.getByText('design_system.spinner_title')).toBeTruthy()
    expect(screen.getByText('design_system.states_title')).toBeTruthy()
  })

  it('renders spinner components', () => {
    render(<DesignSystemPage />)
    expect(screen.getByTestId('spinner-sm')).toBeTruthy()
    expect(screen.getByTestId('spinner-md')).toBeTruthy()
    expect(screen.getByTestId('spinner-lg')).toBeTruthy()
  })

  it('renders empty state with action', () => {
    render(<DesignSystemPage />)
    expect(screen.getByText('design_system.browse_all_books')).toBeTruthy()
  })

  it('renders error state with retry', () => {
    render(<DesignSystemPage />)
    expect(screen.getByText('Retry')).toBeTruthy()
  })
})
