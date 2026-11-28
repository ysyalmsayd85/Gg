import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useSubscriptionStore } from '@/lib/stores/subscription-store'
import type { CurrentPlan, BillingHistory } from '@/lib/api/billing'

const getTiers = vi.fn()
const getCurrentPlan = vi.fn()
const selectPlan = vi.fn()
const getBillingHistory = vi.fn()

vi.mock('@/lib/api/billing', () => ({
  billingApi: {
    getTiers: (...args: unknown[]) => getTiers(...args),
    getCurrentPlan: (...args: unknown[]) => getCurrentPlan(...args),
    selectPlan: (...args: unknown[]) => selectPlan(...args),
    getBillingHistory: (...args: unknown[]) => getBillingHistory(...args),
  },
}))

const FREE_PLAN: CurrentPlan = {
  tenant_id: 't1',
  tier: 'FREE',
  limits: { tier: 'FREE', max_books: 10, max_users: 5, api_rate_per_minute: 60, harvester_priority: 0 },
}

const PAID_PLAN: CurrentPlan = {
  tenant_id: 't1',
  tier: 'PRO',
  limits: { tier: 'PRO', max_books: 100, max_users: 10, api_rate_per_minute: 300, harvester_priority: 1 },
}

const HISTORY_DUE_IN_3_DAYS: BillingHistory = {
  invoices: [],
  next_renewal: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
}

const HISTORY_EXPIRED: BillingHistory = {
  invoices: [],
  next_renewal: new Date(Date.now() - 1000).toISOString(),
}

describe('subscription-store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useSubscriptionStore.setState({
      tiers: [],
      currentPlan: null,
      billingHistory: null,
      loading: false,
      error: null,
      daysUntilRenewal: null,
      isExpiringSoon: false,
      status: 'unknown',
    })
  })

  it('fetchTiers stores tiers and swallows failures', async () => {
    getTiers.mockResolvedValue([PAID_PLAN.limits])
    await useSubscriptionStore.getState().fetchTiers()
    expect(useSubscriptionStore.getState().tiers).toEqual([PAID_PLAN.limits])

    getTiers.mockRejectedValue(new Error('boom'))
    await useSubscriptionStore.getState().fetchTiers()
    expect(useSubscriptionStore.getState().tiers).toEqual([PAID_PLAN.limits])
  })

  it('fetchCurrentPlan computes status from plan + history and resets error', async () => {
    getCurrentPlan.mockResolvedValue(PAID_PLAN)
    getBillingHistory.mockResolvedValue(HISTORY_DUE_IN_3_DAYS)
    await useSubscriptionStore.getState().fetchBillingHistory()

    getCurrentPlan.mockResolvedValue(PAID_PLAN)
    await useSubscriptionStore.getState().fetchCurrentPlan()

    const state = useSubscriptionStore.getState()
    expect(state.currentPlan).toEqual(PAID_PLAN)
    expect(state.status).toBe('expiring_soon')
    expect(state.isExpiringSoon).toBe(true)
    expect(state.daysUntilRenewal).toBe(3)
    expect(state.loading).toBe(false)
    expect(state.error).toBeNull()
  })

  it('fetchCurrentPlan reports an error when the request fails', async () => {
    getCurrentPlan.mockRejectedValue(new Error('down'))
    await useSubscriptionStore.getState().fetchCurrentPlan()
    const state = useSubscriptionStore.getState()
    expect(state.error).toBe('Failed to load current plan')
    expect(state.loading).toBe(false)
  })

  it('treats FREE plans as active with no renewal', async () => {
    getCurrentPlan.mockResolvedValue(FREE_PLAN)
    await useSubscriptionStore.getState().fetchCurrentPlan()
    const state = useSubscriptionStore.getState()
    expect(state.status).toBe('active')
    expect(state.daysUntilRenewal).toBeNull()
    expect(state.isExpiringSoon).toBe(false)
  })

  it('treats a paid plan without next_renewal as active', async () => {
    useSubscriptionStore.setState({ currentPlan: PAID_PLAN })
    getBillingHistory.mockResolvedValue({ invoices: [], next_renewal: null })
    await useSubscriptionStore.getState().fetchBillingHistory()
    expect(useSubscriptionStore.getState().status).toBe('active')
  })

  it('flags an expired renewal as expired with zero days', async () => {
    useSubscriptionStore.setState({ currentPlan: PAID_PLAN })
    getBillingHistory.mockResolvedValue(HISTORY_EXPIRED)
    await useSubscriptionStore.getState().fetchBillingHistory()
    const state = useSubscriptionStore.getState()
    expect(state.status).toBe('expired')
    expect(state.daysUntilRenewal).toBe(0)
    expect(state.isExpiringSoon).toBe(false)
  })

  it('fetchBillingHistory swallows failures', async () => {
    getBillingHistory.mockRejectedValue(new Error('boom'))
    await useSubscriptionStore.getState().fetchBillingHistory()
    expect(useSubscriptionStore.getState().billingHistory).toBeNull()
    expect(useSubscriptionStore.getState().error).toBeNull()
  })

  it('selectPlan updates the current plan after a successful selection', async () => {
    selectPlan.mockResolvedValue({ tenant_id: 't1', tier: 'PRO' })
    getCurrentPlan.mockResolvedValue(PAID_PLAN)
    getBillingHistory.mockResolvedValue({ invoices: [], next_renewal: null })
    await useSubscriptionStore.getState().fetchBillingHistory()

    await useSubscriptionStore.getState().selectPlan('PRO')
    const state = useSubscriptionStore.getState()
    expect(state.currentPlan).toEqual(PAID_PLAN)
    expect(state.error).toBeNull()
  })

  it('selectPlan surfaces an error on failure', async () => {
    selectPlan.mockRejectedValue(new Error('nope'))
    await useSubscriptionStore.getState().selectPlan('PRO')
    expect(useSubscriptionStore.getState().error).toBe('Failed to update plan')
  })
})