'use client'

import { useEffect, useState } from 'react'
import { useWebVitals, type WebVitalMetric } from '@/lib/hooks/use-web-vitals'

const RATING_COLORS: Record<string, string> = {
  good: 'text-green-500',
  'needs-improvement': 'text-yellow-500',
  poor: 'text-red-500',
}

const RATING_BG: Record<string, string> = {
  good: 'bg-green-500/10 border-green-500/20',
  'needs-improvement': 'bg-yellow-500/10 border-yellow-500/20',
  poor: 'bg-red-500/10 border-red-500/20',
}

const RATING_DOT: Record<string, string> = {
  good: 'bg-green-500',
  'needs-improvement': 'bg-yellow-500',
  poor: 'bg-red-500',
}

const LABELS: Record<string, string> = {
  LCP: 'LCP',
  CLS: 'CLS',
  INP: 'INP',
  FCP: 'FCP',
  TTFB: 'TTFB',
  TBT: 'TBT',
}

function MetricRow({ metric }: { metric: WebVitalMetric }) {
  return (
    <div className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${RATING_BG[metric.rating]}`}>
      <div className="flex items-center gap-2">
        <span className={`size-1.5 rounded-full ${RATING_DOT[metric.rating]}`} />
        <span className="text-xs font-medium">{LABELS[metric.name] || metric.name}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className={`text-xs font-mono tabular-nums ${RATING_COLORS[metric.rating]}`}>
          {metric.name === 'CLS' ? metric.value.toFixed(3) : Math.round(metric.value) + 'ms'}
        </span>
        <span className="text-[10px] text-muted-foreground/50">{metric.threshold}</span>
      </div>
    </div>
  )
}

export function WebVitalsReporter() {
  const { metrics, observeLongTasks } = useWebVitals()
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    observeLongTasks()
  }, [observeLongTasks])

  if (process.env.NODE_ENV !== 'development') return null

  const poorCount = metrics.filter((m) => m.rating === 'poor').length
  const needsImprovementCount = metrics.filter((m) => m.rating === 'needs-improvement').length
  const hasIssues = poorCount > 0 || needsImprovementCount > 0

  return (
    <div className="fixed bottom-20 end-4 z-[999]" dir="ltr">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-mono shadow-lg transition-all ${
          poorCount > 0
            ? 'bg-red-600 text-white'
            : needsImprovementCount > 0
              ? 'bg-yellow-500 text-black'
              : 'bg-green-600 text-white'
        }`}
        title="Web Vitals"
      >
        <span className="size-1.5 rounded-full bg-current opacity-60" />
        <span>
          {hasIssues ? `${poorCount ? `🔴${poorCount}` : ''}${needsImprovementCount ? `🟡${needsImprovementCount}` : ''}` : '✅'}
        </span>
      </button>

      {expanded && (
        <div className="absolute bottom-full end-0 mb-2 w-60 rounded-xl border border-border bg-card p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-card-foreground">Web Vitals</span>
            <span className="text-[10px] text-muted-foreground/60">Budgets</span>
          </div>

          <div className="space-y-1">
            {metrics.map((m) => (
              <MetricRow key={m.name} metric={m} />
            ))}
            {metrics.length === 0 && (
              <div className="py-3 text-center text-xs text-muted-foreground/60">
                Waiting for metrics...
              </div>
            )}
          </div>

          <div className="mt-2 border-t border-border/50 pt-2 text-[10px] leading-relaxed text-muted-foreground/60">
            Targets: LCP &lt; 2.5s · CLS &lt; 0.1 · TBT &lt; 200ms
          </div>
        </div>
      )}
    </div>
  )
}
