'use client'

import { useEffect } from 'react'
import { useSubscriptionStore } from '@/lib/stores/subscription-store'
import { useAuthStore } from '@/lib/stores/auth-store'

export function useSubscription() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const {
    tiers,
    currentPlan,
    billingHistory,
    loading,
    error,
    daysUntilRenewal,
    isExpiringSoon,
    status,
    fetchTiers,
    fetchCurrentPlan,
    fetchBillingHistory,
    selectPlan,
  } = useSubscriptionStore()

  useEffect(() => {
    if (!isAuthenticated) return
    fetchCurrentPlan()
    fetchBillingHistory()
  }, [isAuthenticated, fetchCurrentPlan, fetchBillingHistory])

  return {
    tiers,
    currentPlan,
    billingHistory,
    loading,
    error,
    daysUntilRenewal,
    isExpiringSoon,
    status,
    tier: currentPlan?.tier ?? null,
    limits: currentPlan?.limits ?? null,
    isPaid: currentPlan?.tier != null && currentPlan.tier !== 'FREE',
    fetchTiers,
    fetchCurrentPlan,
    fetchBillingHistory,
    selectPlan,
  }
}
