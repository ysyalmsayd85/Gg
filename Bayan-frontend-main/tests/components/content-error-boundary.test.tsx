import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ContentErrorBoundary } from '@/components/content-error-boundary'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => ({
      'error.title': 'حدث خطأ',
      'error.description': 'تعذر تحميل المحتوى',
      'error.try_again': 'حاول مجددًا',
    })[key] || key,
    direction: 'rtl' as const,
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

function Bomb({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('boom')
  }
  return <div>safe content</div>
}

let armed = true

function ControlledBomb() {
  if (armed) {
    throw new Error('boom')
  }
  return <div>safe content</div>
}

let errorSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  armed = true
  errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  errorSpy.mockRestore()
  vi.restoreAllMocks()
})

describe('ContentErrorBoundary', () => {
  it('renders children when nothing throws', () => {
    render(
      <ContentErrorBoundary>
        <div>all good</div>
      </ContentErrorBoundary>,
    )
    expect(screen.getByText('all good')).toBeInTheDocument()
  })

  it('renders the fallback UI when a child throws', () => {
    render(
      <ContentErrorBoundary>
        <Bomb shouldThrow />
      </ContentErrorBoundary>,
    )
    expect(screen.getByText('حدث خطأ')).toBeInTheDocument()
    expect(screen.getByText('boom')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'حاول مجددًا' })).toBeInTheDocument()
  })

  it('resets and re-renders children after retry succeeds', () => {
    render(
      <ContentErrorBoundary>
        <ControlledBomb />
      </ContentErrorBoundary>,
    )
    expect(screen.getByText('حدث خطأ')).toBeInTheDocument()
    armed = false
    fireEvent.click(screen.getByRole('button', { name: 'حاول مجددًا' }))
    expect(screen.queryByText('حدث خطأ')).not.toBeInTheDocument()
    expect(screen.getByText('safe content')).toBeInTheDocument()
  })

  it('honors a custom fallback prop', () => {
    render(
      <ContentErrorBoundary fallback={<div>custom fallback</div>}>
        <Bomb shouldThrow />
      </ContentErrorBoundary>,
    )
    expect(screen.getByText('custom fallback')).toBeInTheDocument()
    expect(screen.queryByText('حدث خطأ')).not.toBeInTheDocument()
  })
})