import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { DesktopNav } from '@/components/desktop-nav'

const { mockFlags } = vi.hoisted(() => ({
  mockFlags: { VOCABULARY: true } as Record<string, boolean>,
}))

vi.mock('@/lib/feature-flags', () => ({
  FEATURE_FLAGS: mockFlags,
}))

const mockIsAdmin = vi.fn()
vi.mock('@/lib/hooks/use-is-admin', () => ({
  useIsAdmin: () => mockIsAdmin(),
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string) => ({
      'nav.home': 'الرئيسية',
      'nav.discover': 'اكتشف',
      'nav.library': 'المكتبة',
      'nav.vocabulary': 'المفردات',
      'nav.bayan_ai': 'المحادثة',
      'nav.profile': 'حسابي',
      'nav.admin': 'الإدارة',
    })[key] || key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const mockRouter = { push: vi.fn() }
const mockPathname = vi.fn()

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname(),
  useRouter: () => mockRouter,
}))

beforeEach(() => {
  mockIsAdmin.mockReset()
  mockRouter.push.mockReset()
  mockFlags.VOCABULARY = true
})

describe('DesktopNav', () => {
  it('renders all 6 base nav items for a non-admin (vocabulary ON by default)', () => {
    mockIsAdmin.mockReturnValue(false)
    mockPathname.mockReturnValue('/')
    render(<DesktopNav />)
    expect(screen.getByText('الرئيسية')).toBeInTheDocument()
    expect(screen.getByText('اكتشف')).toBeInTheDocument()
    expect(screen.getByText('المكتبة')).toBeInTheDocument()
    expect(screen.getByText('المفردات')).toBeInTheDocument()
    expect(screen.getByText('المحادثة')).toBeInTheDocument()
    expect(screen.getByText('حسابي')).toBeInTheDocument()
    expect(screen.queryByText('الإدارة')).not.toBeInTheDocument()
  })

  it('renders the admin item only for admins', () => {
    mockIsAdmin.mockReturnValue(true)
    mockPathname.mockReturnValue('/')
    render(<DesktopNav />)
    expect(screen.getByText('الإدارة')).toBeInTheDocument()
  })

  it('hides when VOCABULARY flag is off', () => {
    mockFlags.VOCABULARY = false
    mockIsAdmin.mockReturnValue(false)
    mockPathname.mockReturnValue('/')
    render(<DesktopNav />)
    expect(screen.queryByText('المفردات')).not.toBeInTheDocument()
  })

  it('returns null on hidden prefixes (/auth)', () => {
    mockPathname.mockReturnValue('/auth/login')
    const { container } = render(<DesktopNav />)
    expect(container.innerHTML).toBe('')
  })

  it('returns null on /reader', () => {
    mockPathname.mockReturnValue('/reader/99')
    const { container } = render(<DesktopNav />)
    expect(container.innerHTML).toBe('')
  })

  it('returns null on /design-system', () => {
    mockPathname.mockReturnValue('/design-system')
    const { container } = render(<DesktopNav />)
    expect(container.innerHTML).toBe('')
  })

  it('marks the active route and navigates on click', () => {
    mockIsAdmin.mockReturnValue(false)
    mockPathname.mockReturnValue('/library')
    render(<DesktopNav />)
    const libBtn = screen.getByText('المكتبة').closest('button')
    expect(libBtn?.className).toContain('text-primary')
    fireEvent.click(libBtn as HTMLButtonElement)
    expect(mockRouter.push).toHaveBeenCalledWith('/library')
  })

  it('home is active only on the exact root path', () => {
    mockIsAdmin.mockReturnValue(false)
    mockPathname.mockReturnValue('/')
    render(<DesktopNav />)
    const homeBtn = screen.getByText('الرئيسية').closest('button')
    expect(homeBtn?.className).toContain('text-primary')
    const discoverBtn = screen.getByText('اكتشف').closest('button')
    expect(discoverBtn?.className).not.toContain('text-primary')
  })
})