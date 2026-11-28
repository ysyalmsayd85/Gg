'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Check, Sparkles, ArrowLeft, ArrowRight, Loader2, ReceiptText, ExternalLink, AlertTriangle } from 'lucide-react'
import { billingApi, type Tier, type CurrentPlan, type Invoice, type InvoiceStatus, type BillingHistory } from '@/lib/api/billing'
import { useAuthStore } from '@/lib/stores/auth-store'
import { useLanguage } from '@/lib/hooks/use-language'
import { isFeatureEnabled } from '@/lib/feature-flags'
import { getIntlLocale } from '@/lib/i18n'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'

/**
 * Server-authoritative rate limits, keyed by tier name. The numbers advertised on
 * the plan cards must match `GET /billing/tiers`, otherwise the console promises
 * a quota the API will not honour (e.g. the FREE tier is 30/min server-side).
 */
type RateLimits = Record<string, number>

function getTierMeta(
  t: ReturnType<typeof useLanguage>['t'],
  rateLimits?: RateLimits,
): Record<string, { label: string; price: string; features: string[]; accent: string }> {
  const perMin = (tierId: string, fallback: number) =>
    t('billing.n_requests_per_min', { count: rateLimits?.[tierId] ?? fallback })

  return {
    FREE: {
      label: t('billing.free_label'),
      price: t('billing.free_price'),
      accent: 'from-gray-400 to-gray-600',
      features: [
        t('billing.up_to_n_books', { count: 100 }),
        t('billing.single_user'),
        perMin('FREE', 10),
        t('billing.priority_low'),
      ],
    },
    BASIC: {
      label: t('billing.basic_label'),
      price: t('billing.basic_price'),
      accent: 'from-blue-400 to-blue-600',
      features: [
        t('billing.up_to_n_books', { count: 1000 }),
        t('billing.up_to_n_users', { count: 5 }),
        perMin('BASIC', 100),
        t('billing.priority_medium'),
      ],
    },
    PRO: {
      label: t('billing.pro_label'),
      price: t('billing.pro_price'),
      accent: 'from-purple-400 to-purple-600',
      features: [
        t('billing.up_to_n_books', { count: 10000 }),
        t('billing.up_to_n_users', { count: 25 }),
        perMin('PRO', 500),
        t('billing.priority_high'),
        t('billing.dedicated_support'),
      ],
    },
    ENTERPRISE: {
      label: t('billing.enterprise_label'),
      price: t('billing.enterprise_price'),
      accent: 'from-amber-400 to-amber-600',
      features: [
        t('billing.unlimited_books'),
        t('billing.up_to_n_users', { count: 999 }),
        perMin('ENTERPRISE', 5000),
        t('billing.priority_max'),
        t('billing.dedicated_account_manager'),
        t('billing.custom_integration'),
      ],
    },
  }
}

const STATUS_STYLES: Record<InvoiceStatus, string> = {
  paid: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  open: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  failed: 'bg-destructive/10 text-destructive',
  void: 'bg-muted text-muted-foreground',
}

function formatDate(value: string | undefined | null, language: string): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(getIntlLocale(language), { dateStyle: 'medium' }).format(date)
}

function formatAmount(invoice: Invoice, language: string): string {
  const currency = invoice.currency?.toUpperCase() || 'USD'
  try {
    return new Intl.NumberFormat(getIntlLocale(language), { style: 'currency', currency }).format(
      invoice.amount_due / 100,
    )
  } catch {
    return `${(invoice.amount_due / 100).toFixed(2)} ${currency}`
  }
}

function TierCard({
  tier,
  current,
  onSelect,
  loading,
  isLowerTier,
  t,
}: {
  tier: Tier
  current: string | null
  onSelect: (tierId: string) => void
  loading: boolean
  isLowerTier: boolean
  t: ReturnType<typeof useLanguage>['t']
}) {
  const tierMeta = getTierMeta(t, { [tier.tier]: tier.api_rate_per_minute })
  const meta = tierMeta[tier.tier] || { label: tier.tier, price: '', accent: 'from-gray-400 to-gray-600', features: [] }
  const isCurrent = current === tier.tier
  return (
    <div
      className={`glass-strong relative flex flex-col rounded-3xl p-6 transition-all hover:-translate-y-1 ${
        isCurrent ? 'ring-2 ring-primary' : ''
      }`}
    >
      {isCurrent && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-4 py-1 text-xs font-bold text-primary-foreground shadow-lg">
          {t('billing.current_plan')}
        </span>
      )}

      <div className="mb-4">
        <h3 className="font-heading text-xl font-extrabold text-foreground">{meta.label}</h3>
        <p className="mt-1 text-2xl font-bold text-foreground">{meta.price}</p>
      </div>

      <ul className="mb-6 flex-1 space-y-2.5">
        {meta.features.map((f) => (
          <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
            <Check className="mt-0.5 size-4 shrink-0 text-secondary" />
            {f}
          </li>
        ))}
      </ul>

      <button
        type="button"
        disabled={isCurrent || loading}
        onClick={() => onSelect(tier.tier)}
        className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition-all ${
          isCurrent
            ? 'bg-accent/50 text-muted-foreground cursor-default'
            : 'bg-primary text-primary-foreground hover:brightness-110 active:scale-[0.98]'
        }`}
      >
        {loading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : isCurrent ? (
          t('billing.current_plan')
        ) : (
          <>
            {t(isLowerTier ? 'billing.downgrade' : 'billing.upgrade')}
            {isLowerTier ? (
              <ArrowLeft className="size-4" />
            ) : (
              <ArrowRight className="size-4" />
            )}
          </>
        )}
      </button>
    </div>
  )
}

function BillingHistoryTab() {
  const { t, language } = useLanguage()
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [history, setHistory] = useState<BillingHistory | null>(null)

  useEffect(() => {
    let cancelled = false
    billingApi
      .getBillingHistory()
      .then((data) => {
        if (!cancelled) {
          setHistory(data)
          setState('ready')
        }
      })
      .catch(() => {
        // The backend is the source of truth: a failure is a real error, not
        // the historical "not available yet" state.
        if (!cancelled) setState('error')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const renewalCountdown = (() => {
    if (!history?.next_renewal) return null
    const renewalDate = new Date(history.next_renewal)
    const now = new Date()
    const diffMs = renewalDate.getTime() - now.getTime()
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
    return days > 0 ? days : null
  })()

  if (state === 'loading') {
    return (
      <div className="flex justify-center py-16" data-testid="history-loading">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    )
  }

  if (state === 'error') {
    return (
      <div
        role="alert"
        aria-live="assertive"
        className="glass-strong mx-auto max-w-xl rounded-3xl p-10 text-center text-sm text-destructive"
        data-testid="history-error"
      >
        <ReceiptText className="mx-auto mb-3 size-10 opacity-40" />
        {t('billing.load_error')}
      </div>
    )
  }

  const invoices = history?.invoices ?? []
  if (invoices.length === 0) {
    return (
      <div className="glass-strong mx-auto max-w-xl rounded-3xl p-10 text-center text-sm text-muted-foreground" data-testid="history-empty">
        <ReceiptText className="mx-auto mb-3 size-10 opacity-40" />
        {t('billing.history_empty')}
      </div>
    )
  }

  return (
    <section className="mx-auto max-w-2xl">
      <h2 className="font-heading mb-1 text-xl font-extrabold text-foreground">{t('billing.history_title')}</h2>
      <p className="mb-6 text-sm text-muted-foreground">{t('billing.history_subtitle')}</p>

      {history?.next_renewal && (
        <div className={`mb-4 rounded-2xl px-4 py-3 text-sm ${
          renewalCountdown !== null && renewalCountdown <= 7
            ? 'border border-yellow-500/30 bg-yellow-500/5'
            : 'bg-muted/50'
        }`}>
          <p className={renewalCountdown !== null && renewalCountdown <= 7 ? 'text-yellow-600 font-semibold' : 'text-muted-foreground'}>
            {t('billing.next_renewal', { date: formatDate(history.next_renewal, language) })}
          </p>
          {renewalCountdown !== null && renewalCountdown <= 7 && (
            <p className="mt-1 text-xs text-yellow-600/80">
              {t('billing.subscription_expiring_soon', { days: renewalCountdown })}
            </p>
          )}
        </div>
      )}

      <ul className="space-y-3">
        {invoices.map((invoice) => (
          <li key={invoice.id} className="glass-strong flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-sm" data-testid="invoice-row">
            <span className="font-bold text-foreground">{invoice.number || invoice.id}</span>
            <span className="text-muted-foreground">{formatDate(invoice.created_at, language)}</span>
            <span className="font-semibold text-foreground">{formatAmount(invoice, language)}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLES[invoice.status] || STATUS_STYLES.void}`}>
              {t(`billing.status_${invoice.status}`)}
            </span>
            {invoice.hosted_invoice_url && /^https?:\/\//.test(invoice.hosted_invoice_url) && (
              <a
                href={invoice.hosted_invoice_url}
                target="_blank"
                rel="noopener noreferrer"
                className="ms-auto inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
              >
                {t('billing.invoice_view')}
                <ExternalLink className="size-3.5" />
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

// Internal-testing escape hatch that bypasses hosted checkout and switches
// plans without collecting payment. Defaults OFF; must never be enabled in
// production (real tier enforcement is server-side).
function allowDirectSwitch(): boolean {
  return process.env.NEXT_PUBLIC_BILLING_ALLOW_DIRECT_SWITCH === 'true'
}

export function BillingPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const isInitialized = useAuthStore((s) => s.isInitialized)
  const { t } = useLanguage()
  const [tiers, setTiers] = useState<Tier[]>([])
  const [currentPlan, setCurrentPlan] = useState<CurrentPlan | null>(null)
  const [loading, setLoading] = useState(true)
  const [selecting, setSelecting] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'plans' | 'history'>('plans')
  const [downgradeTarget, setDowngradeTarget] = useState<string | null>(null)
  const [hasFailedInvoice, setHasFailedInvoice] = useState(false)

  const TIER_ORDER = ['FREE', 'BASIC', 'PRO', 'ENTERPRISE']
  const isDowngrade = (target: string) => {
    if (!currentPlan) return false
    const currentIdx = TIER_ORDER.indexOf(currentPlan.tier.toUpperCase())
    const targetIdx = TIER_ORDER.indexOf(target.toUpperCase())
    return targetIdx < currentIdx
  }

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.push('/auth')
      return
    }

    async function load() {
      try {
        const [tiersData, planData] = await Promise.all([
          billingApi.getTiers(),
          billingApi.getCurrentPlan(),
        ])
        setTiers(tiersData)
        setCurrentPlan(planData)
      } catch {
        setError(t('billing.load_error'))
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [isAuthenticated, isInitialized, router, t])

  useEffect(() => {
    const status = searchParams.get('checkout')
    if (!status) return
    if (status === 'success') {
      setInfo(t('billing.checkout_success'))
      billingApi.getCurrentPlan().then(setCurrentPlan).catch(() => {})
    } else if (status === 'cancelled') {
      setInfo(t('billing.checkout_cancelled'))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Check for failed invoices
  useEffect(() => {
    if (activeTab !== 'history') return
    billingApi.getBillingHistory().then((history) => {
      const hasFailed = history.invoices.some((inv) => inv.status === 'failed')
      setHasFailedInvoice(hasFailed)
    }).catch(() => {})
  }, [activeTab])

  const handleSelect = async (tier: string) => {
    // Show confirmation dialog for downgrades
    if (isDowngrade(tier)) {
      setDowngradeTarget(tier)
      return
    }

    setSelecting(tier)
    setInfo(null)
    setError(null)

    // Paid tiers must go through hosted checkout so payment is actually
    // collected. There is deliberately no silent fallback to /billing/select:
    // on checkout failure we show an error and keep the current tier.
    if (!allowDirectSwitch() && tier.toUpperCase() !== 'FREE') {
      try {
        const session = await billingApi.startCheckout(tier)
        setInfo(t('billing.checkout_redirecting'))
        if (session.checkout_url && /^https?:\/\//.test(session.checkout_url)) {
          window.location.assign(session.checkout_url)
        }
      } catch {
        setError(t('billing.checkout_error'))
      } finally {
        setSelecting(null)
      }
      return
    }

    try {
      await billingApi.selectPlan(tier)
      const planData = await billingApi.getCurrentPlan()
      setCurrentPlan(planData)
      setInfo(t('billing.plan_updated'))
    } catch {
      setError(t('billing.update_error') || t('billing.load_error'))
    } finally {
      setSelecting(null)
    }
  }

  const confirmDowngrade = async () => {
    if (!downgradeTarget) return
    setDowngradeTarget(null)
    setSelecting(downgradeTarget)
    setInfo(null)
    setError(null)

    try {
      await billingApi.selectPlan(downgradeTarget)
      const planData = await billingApi.getCurrentPlan()
      setCurrentPlan(planData)
      setInfo(t('billing.plan_updated'))
    } catch {
      setError(t('billing.update_error') || t('billing.load_error'))
    } finally {
      setSelecting(null)
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </main>
    )
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8 sm:px-6">
      <header className="glass-strong mb-6 rounded-3xl p-8 text-center">
        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary text-white shadow-lg">
          <Sparkles className="size-7" />
        </div>
        <h1 className="font-heading text-3xl font-extrabold text-foreground">
          {t('billing.plans_title')}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t('billing.plans_subtitle')}
        </p>
      </header>

      <div className="mb-8 flex justify-center" role="tablist" aria-label={t('billing.plans_title')}>
        {(
          [
            ['plans', t('billing.tab_plans')],
            ['history', t('billing.tab_history')],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`rounded-full px-5 py-2 text-sm font-bold transition-colors ${
              activeTab === id ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-6 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-center text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {info && (
        <div
          role="status"
          aria-live="polite"
          className="mb-6 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-center text-sm text-primary"
        >
          {info}
        </div>
      )}

      {activeTab === 'plans' ? (
        <>
          {hasFailedInvoice && (
            <div className="mb-6 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-center text-sm text-destructive">
              <AlertTriangle className="mx-auto mb-1 size-4" />
              {t('billing.failed_invoice_warning')}
            </div>
          )}

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {tiers.map((tier) => (
              <TierCard
                key={tier.tier}
                tier={tier}
                current={currentPlan?.tier ?? null}
                onSelect={handleSelect}
                loading={selecting === tier.tier}
                isLowerTier={isDowngrade(tier.tier)}
                t={t}
              />
            ))}
          </div>

          {currentPlan && (
            <div className="glass-strong mt-8 rounded-3xl p-6 text-center">
              <p className="text-sm text-muted-foreground">
                {t('billing.current_plan_label')} <span className="font-bold text-foreground">{getTierMeta(t)[currentPlan.tier]?.label || currentPlan.tier}</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t('billing.plan_limits', { max_users: currentPlan.limits.max_users, max_books: currentPlan.limits.max_books })}
              </p>
            </div>
          )}
        </>
      ) : (
        <BillingHistoryTab />
      )}

      {/* Downgrade confirmation dialog */}
      <Dialog open={downgradeTarget !== null} onOpenChange={(open) => { if (!open) setDowngradeTarget(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('billing.downgrade_confirm_title')}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t('billing.downgrade_confirm_desc', {
              from: getTierMeta(t)[currentPlan?.tier || '']?.label || currentPlan?.tier || '',
              to: getTierMeta(t)[downgradeTarget || '']?.label || downgradeTarget || '',
            })}
          </p>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setDowngradeTarget(null)}
              className="rounded-xl bg-accent/50 px-4 py-2 text-sm font-bold text-foreground transition-colors hover:bg-accent"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={confirmDowngrade}
              className="rounded-xl bg-destructive px-4 py-2 text-sm font-bold text-destructive-foreground transition-colors hover:brightness-110"
            >
              {t('billing.downgrade_confirm_action')}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}

function BillingFeatureDisabled() {
  const { t } = useLanguage()
  return (
    <main className="flex min-h-screen items-center justify-center">
      <p className="text-muted-foreground">{t('common.feature_disabled')}</p>
    </main>
  )
}

export default function BillingPage() {
  if (!isFeatureEnabled('BILLING')) {
    return <BillingFeatureDisabled />
  }
  return <BillingPageContent />
}
