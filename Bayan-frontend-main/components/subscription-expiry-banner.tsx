'use client'

import { useRouter } from 'next/navigation'
import { AlertTriangle, Clock, ArrowRight } from 'lucide-react'
import { useSubscription } from '@/lib/hooks/use-subscription'
import { useLanguage } from '@/lib/hooks/use-language'

export function SubscriptionExpiryBanner() {
  const { t } = useLanguage()
  const router = useRouter()
  const { status, daysUntilRenewal, tier, isPaid } = useSubscription()

  if (!isPaid) return null
  if (status === 'active') return null

  if (status === 'expired') {
    return (
      <div className="mb-4 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3">
        <div className="flex items-center gap-3">
          <AlertTriangle className="size-5 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-destructive">
              {t('billing.subscription_expired')}
            </p>
            <p className="text-xs text-muted-foreground">
              {t('billing.subscription_expired_desc', { tier: tier || '' })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push('/billing')}
            className="flex shrink-0 items-center gap-1 rounded-xl bg-destructive px-3 py-1.5 text-xs font-bold text-destructive-foreground transition-colors hover:brightness-110"
          >
            {t('billing.renew_now')}
            <ArrowRight className="size-3" />
          </button>
        </div>
      </div>
    )
  }

  if (status === 'expiring_soon' && daysUntilRenewal !== null) {
    return (
      <div className="mb-4 rounded-2xl border border-yellow-500/30 bg-yellow-500/5 px-4 py-3">
        <div className="flex items-center gap-3">
          <Clock className="size-5 shrink-0 text-yellow-600" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-yellow-600">
              {t('billing.subscription_expiring_soon', { days: daysUntilRenewal })}
            </p>
            <p className="text-xs text-muted-foreground">
              {t('billing.subscription_expiring_desc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push('/billing')}
            className="flex shrink-0 items-center gap-1 rounded-xl bg-yellow-500 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:brightness-110"
          >
            {t('billing.manage_plan')}
            <ArrowRight className="size-3" />
          </button>
        </div>
      </div>
    )
  }

  return null
}
