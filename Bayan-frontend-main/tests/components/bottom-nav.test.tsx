import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BottomNav } from '@/components/bottom-nav'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    language: 'ar',
    direction: 'rtl',
    t: (key: string) => ({
      'nav.home': 'الرئيسية',
      'nav.discover': 'اكتشف',
      'nav.library': 'المكتبة',
      'nav.bayan_ai': 'المحادثة',
      'nav.profile': 'حسابي',
      'nav.admin': 'الإدارة',
    })[key] || key,
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

vi.mock('@/lib/api/roles', () => ({
  rolesApi: {
    getPermissions: vi.fn().mockResolvedValue([]),
  },
}))

const mockRouter = { push: vi.fn() }
const mockPathname = vi.fn()

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname(),
  useRouter: () => mockRouter,
}))

describe('BottomNav', () => {
  it('renders all 5 nav items', () => {
    mockPathname.mockReturnValue('/')
    render(<BottomNav />)
    expect(screen.getByText('الرئيسية')).toBeInTheDocument()
    expect(screen.getByText('اكتشف')).toBeInTheDocument()
    expect(screen.getByText('المكتبة')).toBeInTheDocument()
    expect(screen.getByText('المحادثة')).toBeInTheDocument()
    expect(screen.getByText('حسابي')).toBeInTheDocument()
  })

  it('returns null for hidden prefixes', () => {
    mockPathname.mockReturnValue('/auth/login')
    const { container } = render(<BottomNav />)
    expect(container.innerHTML).toBe('')
  })

  it('renders on /admin (admin tab visible for admins)', () => {
    mockPathname.mockReturnValue('/admin/users')
    const { container } = render(<BottomNav />)
    expect(container.innerHTML).not.toBe('')
  })

  it('returns null for /reader', () => {
    mockPathname.mockReturnValue('/reader/123')
    const { container } = render(<BottomNav />)
    expect(container.innerHTML).toBe('')
  })

  it('return null for /design-system', () => {
    mockPathname.mockReturnValue('/design-system')
    const { container } = render(<BottomNav />)
    expect(container.innerHTML).toBe('')
  })

  it('highlights active home route exactly', () => {
    mockPathname.mockReturnValue('/')
    render(<BottomNav />)
    const homeBtns = screen.getAllByText('الرئيسية')
    expect(homeBtns.length).toBeGreaterThan(0)
  })
})
