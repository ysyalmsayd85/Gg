import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'

const authIsAuthenticated = vi.fn()
const fetchCurrentPlan = vi.fn()
const fetchBillingHistory = vi.fn()

vi.mock('@/lib/stores/auth-store', () => ({
  useAuthStore: (selector: (s: unknown) => unknown) => selector({ isAuthenticated: authIsAuthenticated() }),
}))

vi.mock('@/lib/stores/subscription-store', () => ({
  useSubscriptionStore: () => ({
    tiers: [],
    currentPlan: { tier: 'PRO', limits: { tier: 'PRO', max_books: 100 } },
    billingHistory: null,
    loading: true,
    error: null,
    daysUntilRenewal: 12,
    isExpiringSoon: false,
    status: 'active',
    fetchTiers: vi.fn(),
    fetchCurrentPlan,
    fetchBillingHistory,
    selectPlan: vi.fn(),
  }),
}))

import { useSubscription } from '@/lib/hooks/use-subscription'

describe('useSubscription', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authIsAuthenticated.mockReturnValue(false)
  })

  it('skips fetching when the user is not authenticated', () => {
    renderHook(() => useSubscription())
    expect(fetchCurrentPlan).not.toHaveBeenCalled()
    expect(fetchBillingHistory).not.toHaveBeenCalled()
  })

  it('fetches plan + history when authenticated and exposes plan metadata', () => {
    authIsAuthenticated.mockReturnValue(true)
    const { result } = renderHook(() => useSubscription())

    expect(fetchCurrentPlan).toHaveBeenCalledTimes(1)
    expect(fetchBillingHistory).toHaveBeenCalledTimes(1)
    expect(result.current.tier).toBe('PRO')
    expect(result.current.limits).toEqual({ tier: 'PRO', max_books: 100 })
    expect(result.current.isPaid).toBe(true)
    expect(result.current.daysUntilRenewal).toBe(12)
    expect(result.current.isExpiringSoon).toBe(false)
    expect(result.current.status).toBe('active')
  })

  it('re-fetches when the auth state toggles on', () => {
    const { rerender } = renderHook(() => useSubscription())
    expect(fetchCurrentPlan).not.toHaveBeenCalled()

    authIsAuthenticated.mockReturnValue(true)
    rerender()
    expect(fetchCurrentPlan).toHaveBeenCalledTimes(1)
  })

  it('exposes tier/limits when a paid plan is present', () => {
    authIsAuthenticated.mockReturnValue(true)
    const { result } = renderHook(() => useSubscription())
    expect(result.current.tier).toBe('PRO')
    expect(result.current.isPaid).toBe(true)
  })
})