import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import { InstallBanner } from '@/components/install-banner'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (k: string) => ({
      'common.install_title': 'ثبّت مكتبة بيان',
      'common.install_desc': 'اقرأ في أي وقت، حتى دون اتصال بالإنترنت.',
      'common.install_button': 'تثبيت',
      'common.install_ios_title': 'أضف مكتبة بيان إلى الشاشة الرئيسية',
      'common.install_ios_desc': 'اقرأها كتطبيق — افتحها مباشرة من الشاشة الرئيسية.',
      'common.install_ios_share': 'اضغط مشاركة',
      'common.install_ios_home': 'أضف إلى الشاشة الرئيسية',
      'common.install_ios_done': 'حسنًا',
      'common.close': 'إغلاق',
    }[k] ?? k),
    direction: 'rtl' as const,
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, style, animate, ...props }: any) => (
      <div style={{ ...style, ...animate }} {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}))

beforeEach(() => {
  sessionStorage.clear()
  vi.restoreAllMocks()
})

const originalUA = window.navigator.userAgent

afterEach(() => {
  Object.defineProperty(window.navigator as any, 'userAgent', {
    value: originalUA,
    configurable: true,
  })
})

describe('InstallBanner', () => {
  it('is hidden by default (no beforeinstallprompt event)', () => {
    render(<InstallBanner />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('becomes visible when beforeinstallprompt fires', async () => {
    render(<InstallBanner />)

    const mockPromptEvent = new Event('beforeinstallprompt') as any
    mockPromptEvent.preventDefault = vi.fn()
    mockPromptEvent.prompt = vi.fn()
    mockPromptEvent.userChoice = Promise.resolve({ outcome: 'accepted' })

    await act(async () => {
      window.dispatchEvent(mockPromptEvent)
    })

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
    expect(screen.getByText('ثبّت مكتبة بيان')).toBeInTheDocument()
    expect(screen.getByText('اقرأ في أي وقت، حتى دون اتصال بالإنترنت.')).toBeInTheDocument()
  })

  it('shows install button', async () => {
    render(<InstallBanner />)
    const mockPromptEvent = new Event('beforeinstallprompt') as any
    mockPromptEvent.preventDefault = vi.fn()
    mockPromptEvent.prompt = vi.fn()
    mockPromptEvent.userChoice = Promise.resolve({ outcome: 'accepted' })
    await act(async () => {
      window.dispatchEvent(mockPromptEvent)
    })

    await waitFor(() => {
      expect(screen.getByText('تثبيت')).toBeInTheDocument()
    })
  })

  it('shows dismiss button', async () => {
    render(<InstallBanner />)
    const mockPromptEvent = new Event('beforeinstallprompt') as any
    mockPromptEvent.preventDefault = vi.fn()
    mockPromptEvent.prompt = vi.fn()
    mockPromptEvent.userChoice = Promise.resolve({ outcome: 'accepted' })
    await act(async () => {
      window.dispatchEvent(mockPromptEvent)
    })

    await waitFor(() => {
      expect(screen.getByLabelText('إغلاق')).toBeInTheDocument()
    })
  })

  it('respects dismissed state in sessionStorage', () => {
    sessionStorage.setItem('bayan-install-dismissed', '1')
    render(<InstallBanner />)

    const mockPromptEvent = new Event('beforeinstallprompt') as any
    mockPromptEvent.preventDefault = vi.fn()
    mockPromptEvent.prompt = vi.fn()
    mockPromptEvent.userChoice = Promise.resolve({ outcome: 'accepted' })
    window.dispatchEvent(mockPromptEvent)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows iOS-specific "Add to Home Screen" guidance on iOS Safari', async () => {
    // iPadOS 13+ / iOS Safari: no beforeinstallprompt event ever fires.
    Object.defineProperty(window.navigator as any, 'userAgent', {
      value: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      configurable: true,
    })
    render(<InstallBanner />)

    await waitFor(() => {
      expect(screen.getByText('أضف مكتبة بيان إلى الشاشة الرئيسية')).toBeInTheDocument()
      expect(screen.getByText('اضغط مشاركة')).toBeInTheDocument()
      expect(screen.getByText('أضف إلى الشاشة الرئيسية')).toBeInTheDocument()
    })
  })

  it('does not show the iOS banner on a desktop Chromium user agent', () => {
    Object.defineProperty(window.navigator as any, 'userAgent', {
      value: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      configurable: true,
    })
    render(<InstallBanner />)
    expect(screen.queryByText('أضف مكتبة بيان إلى الشاشة الرئيسية')).not.toBeInTheDocument()
  })

  it('does not show the iOS banner on iOS Chrome (CriOS)', () => {
    Object.defineProperty(window.navigator as any, 'userAgent', {
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.0.0 Mobile/15E148 Safari/604.1',
      configurable: true,
    })
    render(<InstallBanner />)
    expect(screen.queryByText('أضف مكتبة بيان إلى الشاشة الرئيسية')).not.toBeInTheDocument()
  })
})
