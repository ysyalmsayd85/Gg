import { create } from 'zustand'
import { billingApi, type Tier, type CurrentPlan, type BillingHistory } from '@/lib/api/billing'

export type SubscriptionStatus = 'active' | 'expiring_soon' | 'expired' | 'unknown'

interface SubscriptionState {
  tiers: Tier[]
  currentPlan: CurrentPlan | null
  billingHistory: BillingHistory | null
  loading: boolean
  error: string | null

  fetchTiers: () => Promise<void>
  fetchCurrentPlan: () => Promise<void>
  fetchBillingHistory: () => Promise<void>
  selectPlan: (tier: string) => Promise<void>

  /** Days until next renewal (null if no renewal date or FREE tier) */
  daysUntilRenewal: number | null
  /** Whether subscription is expiring within 7 days */
  isExpiringSoon: boolean
  /** Computed subscription status */
  status: SubscriptionStatus
}

function computeStatus(plan: CurrentPlan | null, history: BillingHistory | null): {
  status: SubscriptionStatus
  daysUntilRenewal: number | null
  isExpiringSoon: boolean
} {
  if (!plan) {
    return { status: 'unknown', daysUntilRenewal: null, isExpiringSoon: false }
  }

  if (plan.tier === 'FREE') {
    return { status: 'active', daysUntilRenewal: null, isExpiringSoon: false }
  }

  const nextRenewal = history?.next_renewal
  if (!nextRenewal) {
    return { status: 'active', daysUntilRenewal: null, isExpiringSoon: false }
  }

  const renewalDate = new Date(nextRenewal)
  const now = new Date()
  const diffMs = renewalDate.getTime() - now.getTime()
  const daysUntilRenewal = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

  if (daysUntilRenewal <= 0) {
    return { status: 'expired', daysUntilRenewal: 0, isExpiringSoon: false }
  }
  if (daysUntilRenewal <= 7) {
    return { status: 'expiring_soon', daysUntilRenewal, isExpiringSoon: true }
  }

  return { status: 'active', daysUntilRenewal, isExpiringSoon: false }
}

export const useSubscriptionStore = create<SubscriptionState>((set, get) => ({
  tiers: [],
  currentPlan: null,
  billingHistory: null,
  loading: false,
  error: null,
  daysUntilRenewal: null,
  isExpiringSoon: false,
  status: 'unknown',

  fetchTiers: async () => {
    try {
      const tiers = await billingApi.getTiers()
      set({ tiers })
    } catch {
      // Silently fail — tiers are non-critical
    }
  },

  fetchCurrentPlan: async () => {
    try {
      set({ loading: true, error: null })
      const plan = await billingApi.getCurrentPlan()
      const history = get().billingHistory
      const computed = computeStatus(plan, history)
      set({ currentPlan: plan, ...computed, loading: false })
    } catch {
      set({ error: 'Failed to load current plan', loading: false })
    }
  },

  fetchBillingHistory: async () => {
    try {
      const history = await billingApi.getBillingHistory()
      const plan = get().currentPlan
      const computed = computeStatus(plan, history)
      set({ billingHistory: history, ...computed })
    } catch {
      // Non-critical
    }
  },

  selectPlan: async (tier: string) => {
    try {
      await billingApi.selectPlan(tier)
      const plan = await billingApi.getCurrentPlan()
      const history = get().billingHistory
      const computed = computeStatus(plan, history)
      set({ currentPlan: plan, ...computed })
    } catch {
      set({ error: 'Failed to update plan' })
    }
  },
}))
