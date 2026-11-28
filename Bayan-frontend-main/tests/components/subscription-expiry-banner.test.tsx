import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { SubscriptionExpiryBanner } from '@/components/subscription-expiry-banner'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string, params?: Record<string, string | number>): string => {
      const map: Record<string, string> = {
        'billing.subscription_expired': 'انتهى اشتراكك',
        'billing.subscription_expired_desc': 'وقع توقف، التجديد يبدأ من جديد',
        'billing.renew_now': 'جدّد الآن',
        'billing.subscription_expiring_soon': 'سينتهي الاشتراك خلال {{days}} يوم',
        'billing.subscription_expiring_desc': 'جدّد في الوقت المناسب',
        'billing.manage_plan': 'إدارة الباقة',
      }
      const value = map[key] ?? key
      return params ? value.replace('{{days}}', String(params.days ?? '')) : value
    },
    direction: 'rtl' as const,
    language: 'ar',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const mockSub = vi.fn()
vi.mock('@/lib/hooks/use-subscription', () => ({
  useSubscription: () => mockSub(),
}))

const mockRouter = { push: vi.fn() }
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => mockRouter,
}))

beforeEach(() => {
  mockSub.mockReset()
  mockRouter.push.mockReset()
})

describe('SubscriptionExpiryBanner', () => {
  it('renders nothing for free (non-paid) users', () => {
    mockSub.mockReturnValue({ status: 'active', daysUntilRenewal: null, tier: 'FREE', isPaid: false })
    const { container } = render(<SubscriptionExpiryBanner />)
    expect(container.innerHTML).toBe('')
  })

  it('renders nothing while the subscription is active', () => {
    mockSub.mockReturnValue({ status: 'active', daysUntilRenewal: 20, tier: 'PRO', isPaid: true })
    const { container } = render(<SubscriptionExpiryBanner />)
    expect(container.innerHTML).toBe('')
  })

  it('shows the expired banner with a renew action', () => {
    mockSub.mockReturnValue({ status: 'expired', daysUntilRenewal: null, tier: 'PRO', isPaid: true })
    render(<SubscriptionExpiryBanner />)
    expect(screen.getByText('انتهى اشتراكك')).toBeInTheDocument()
    const renew = screen.getByRole('button', { name: 'جدّد الآن' })
    fireEvent.click(renew)
    expect(mockRouter.push).toHaveBeenCalledWith('/billing')
  })

  it('shows the expiring-soon banner with a manage-plan action', () => {
    mockSub.mockReturnValue({ status: 'expiring_soon', daysUntilRenewal: 3, tier: 'PRO', isPaid: true })
    render(<SubscriptionExpiryBanner />)
    expect(screen.getByText('سينتهي الاشتراك خلال 3 يوم')).toBeInTheDocument()
    const manage = screen.getByRole('button', { name: 'إدارة الباقة' })
    fireEvent.click(manage)
    expect(mockRouter.push).toHaveBeenCalledWith('/billing')
  })

  it('renders nothing when expiring soon but renewal date is unknown', () => {
    mockSub.mockReturnValue({ status: 'expiring_soon', daysUntilRenewal: null, tier: 'PRO', isPaid: true })
    const { container } = render(<SubscriptionExpiryBanner />)
    expect(container.innerHTML).toBe('')
  })
})