'use client'

import { useReportWebVitals } from 'next/web-vitals'
import { useCallback, useRef, useState } from 'react'

export interface WebVitalMetric {
  name: string
  value: number
  rating: 'good' | 'needs-improvement' | 'poor'
  threshold: string
}

export interface WebVitalsState {
  metrics: WebVitalMetric[]
  tbt: number
  longTasks: number
}

const BUDGETS: Record<string, { good: number; poor: number; label: string }> = {
  LCP: { good: 2500, poor: 4000, label: 'Largest Contentful Paint' },
  CLS: { good: 0.1, poor: 0.25, label: 'Cumulative Layout Shift' },
  INP: { good: 200, poor: 500, label: 'Interaction to Next Paint' },
  FCP: { good: 1800, poor: 3000, label: 'First Contentful Paint' },
  TTFB: { good: 800, poor: 1800, label: 'Time to First Byte' },
}

function getRating(name: string, value: number): { rating: WebVitalMetric['rating']; threshold: string } {
  const budget = BUDGETS[name]
  if (!budget) return { rating: 'good', threshold: '-' }
  if (value <= budget.good) return { rating: 'good', threshold: `< ${budget.good}${name === 'CLS' ? '' : 'ms'}` }
  if (value <= budget.poor) return { rating: 'needs-improvement', threshold: `< ${budget.poor}${name === 'CLS' ? '' : 'ms'}` }
  return { rating: 'poor', threshold: `>= ${budget.poor}${name === 'CLS' ? '' : 'ms'}` }
}

const round = (v: number, d = 0) => Math.round(v * 10 ** d) / 10 ** d

export function useWebVitals() {
  const [metrics, setMetrics] = useState<WebVitalMetric[]>([])
  const [tbt, setTbt] = useState(0)
  const [longTasks, setLongTasks] = useState(0)
  const observedLongTasks = useRef(false)

  const report = useCallback(
    (metric: { name: string; value: number }) => {
      const { name, value } = metric
      const { rating, threshold } = getRating(name, value)
      const entry: WebVitalMetric = {
        name,
        value: name === 'CLS' ? round(value, 3) : round(value),
        rating,
        threshold,
      }
      setMetrics((prev) => {
        const idx = prev.findIndex((m) => m.name === name)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = entry
          return next
        }
        return [...prev, entry]
      })

      if (rating === 'poor') {
        console.warn(`[Perf Budget] ${name}=${value} — POOR (threshold: ${threshold})`)
      } else if (rating === 'needs-improvement') {
        console.info(`[Perf Budget] ${name}=${value} — needs improvement (threshold: ${threshold})`)
      }
    },
    [],
  )

  useReportWebVitals(report)

  const observeLongTasks = useCallback(() => {
    if (typeof window === 'undefined' || observedLongTasks.current) return
    observedLongTasks.current = true
    try {
      const observer = new PerformanceObserver((list) => {
        let total = 0
        let count = 0
        for (const entry of list.getEntries()) {
          if (entry.duration > 50) {
            total += entry.duration - 50
            count++
          }
        }
        if (count > 0) {
          setTbt((prev) => round(prev + total))
          setLongTasks((prev) => prev + count)
          if (total > 200) {
            console.warn(`[Perf Budget] TBT estimated +${round(total)}ms (${count} long tasks ≥50ms)`)
          }
        }
      })
      observer.observe({ type: 'longtask', buffered: true })
    } catch { /* unsupported */ }
  }, [])

  const allMetrics: WebVitalMetric[] = [
    ...metrics,
    { name: 'TBT', value: round(tbt), rating: tbt <= 200 ? 'good' : tbt <= 600 ? 'needs-improvement' : 'poor', threshold: '< 200ms' },
  ]

  return {
    metrics: allMetrics,
    tbt,
    longTasks,
    observeLongTasks,
    budgets: BUDGETS,
  }
}
