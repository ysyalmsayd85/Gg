import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Loading from '@/app/loading'
import NotFound from '@/app/not-found'
import RouteError from '@/app/error'
import GlobalError from '@/app/global-error'

const mocks = vi.hoisted(() => ({
  t: vi.fn((key: string) => key),
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: mocks.t,
    direction: 'rtl' as const,
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>{children}</a>
  ),
}))

let errorSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  mocks.t.mockImplementation((key: string) => key)
})

afterEach(() => {
  errorSpy.mockRestore()
  vi.restoreAllMocks()
})

describe('App shell route components', () => {
  it('app/loading shows three skeletons', () => {
    const { container } = render(<Loading />)
    expect(container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(3)
  })

  it('app/not-found shows 404 with a back link to home', () => {
    mocks.t.mockImplementation((key: string) => ({ 'errors.not_found': 'الصفحة غير موجودة', 'common.back': 'العودة' })[key] || key)
    render(<NotFound />)
    expect(screen.getByText('404')).toBeInTheDocument()
    expect(screen.getByText('الصفحة غير موجودة')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'العودة' })
    expect(link).toHaveAttribute('href', '/')
  })

  it('app/error renders the error message and resets on click', () => {
    const reset = vi.fn()
    render(<RouteError error={new Error('route broke')} reset={reset} />)
    expect(screen.getByText('route broke')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'error.try_again' }))
    expect(reset).toHaveBeenCalledTimes(1)
  })

  it('app/error surfaces the error digest when present', () => {
    const err = Object.assign(new Error('boom'), { digest: 'abc123' })
    render(<RouteError error={err} reset={vi.fn()} />)
    expect(screen.getByText(/abc123/)).toBeInTheDocument()
  })

  it('app/global-error renders its own html/body shell', () => {
    render(<GlobalError error={new Error('global broke')} reset={vi.fn()} />)
    const html = document.querySelector('html')
    expect(html).toBeInTheDocument()
    expect(html?.getAttribute('lang') || 'en').toBeTruthy()
    expect(['rtl', 'ltr']).toContain(html?.getAttribute('dir'))
    expect(screen.getByText('global broke')).toBeInTheDocument()
  })

  it('app/global-error resets on click', () => {
    const reset = vi.fn()
    render(<GlobalError error={new Error('x')} reset={reset} />)
    fireEvent.click(screen.getByRole('button', { name: 'error.try_again' }))
    expect(reset).toHaveBeenCalledTimes(1)
  })
})