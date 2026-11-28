import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PageTransition } from '@/components/page-transition'

const mocks = vi.hoisted(() => ({
  useReducedMotion: vi.fn().mockReturnValue(false),
  motionProps: [] as any[],
}))

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => {
      mocks.motionProps.push(props)
      return <div data-testid="pt-wrapper" {...props}>{children}</div>
    },
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
  useReducedMotion: () => mocks.useReducedMotion(),
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    direction: 'rtl' as const,
    language: 'ar',
    t: (k: string) => k,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

beforeEach(() => {
  mocks.useReducedMotion.mockReturnValue(false)
  mocks.motionProps.length = 0
})

describe('PageTransition', () => {
  it('wraps children in a keyed motion container', () => {
    render(<PageTransition><p>content</p></PageTransition>)
    const wrapper = screen.getByTestId('pt-wrapper')
    expect(wrapper).toBeInTheDocument()
    expect(wrapper.textContent).toContain('content')
  })

  it('uses negative initial x for RTL direction', () => {
    render(<PageTransition><p>content</p></PageTransition>)
    const latest = mocks.motionProps[mocks.motionProps.length - 1]
    expect(latest.initial).toMatchObject({ opacity: 0, x: -20 })
  })

  it('skips animation entirely when the user prefers reduced motion', () => {
    mocks.useReducedMotion.mockReturnValue(true)
    const { container } = render(<PageTransition><p>plain</p></PageTransition>)
    expect(screen.queryByTestId('pt-wrapper')).not.toBeInTheDocument()
    expect(container.textContent).toContain('plain')
  })
})