'use client'

import { useCallback } from 'react'
import { useLanguage } from '@/lib/hooks/use-language'

type YearRangeSliderProps = {
  min: number
  max: number
  value: [number, number]
  onChange: (value: [number, number]) => void
}

export function YearRangeSlider({ min, max, value, onChange }: YearRangeSliderProps) {
  const { t } = useLanguage()
  const [low, high] = value
  const range = max - min || 1
  const startPct = ((low - min) / range) * 100
  const endPct = ((high - min) / range) * 100

  const handleLow = useCallback(
    (v: number) => onChange([Math.min(v, high), high]),
    [high, onChange],
  )
  const handleHigh = useCallback(
    (v: number) => onChange([low, Math.max(v, low)]),
    [low, onChange],
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between text-sm font-semibold text-foreground">
        <span className="rounded-lg bg-accent px-3 py-1 text-primary">{low}</span>
        <span className="text-muted-foreground">{t('explore.to')}</span>
        <span className="rounded-lg bg-accent px-3 py-1 text-primary">{high}</span>
      </div>

      {/* In RTL the visual start is on the right; offset from the inline-end. */}
      <div className="relative h-8">
        <div className="absolute top-1/2 h-1.5 w-full -translate-y-1/2 rounded-full bg-muted" />
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-primary"
          style={{ insetInlineStart: `${startPct}%`, width: `${endPct - startPct}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          value={low}
          onChange={(e) => handleLow(Number(e.target.value))}
          aria-label={t('explore.oldest_year')}
          className="range-thumb pointer-events-none absolute top-0 h-8 w-full appearance-none bg-transparent"
        />
        <input
          type="range"
          min={min}
          max={max}
          value={high}
          onChange={(e) => handleHigh(Number(e.target.value))}
          aria-label={t('explore.newest_year')}
          className="range-thumb pointer-events-none absolute top-0 h-8 w-full appearance-none bg-transparent"
        />
      </div>

      <style jsx>{`
        .range-thumb::-webkit-slider-thumb {
          pointer-events: auto;
          appearance: none;
          height: 1.25rem;
          width: 1.25rem;
          border-radius: 9999px;
          background: var(--primary);
          border: 3px solid var(--card);
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
          cursor: pointer;
        }
        .range-thumb::-moz-range-thumb {
          pointer-events: auto;
          height: 1.25rem;
          width: 1.25rem;
          border-radius: 9999px;
          background: var(--primary);
          border: 3px solid var(--card);
          box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
          cursor: pointer;
        }
      `}</style>
    </div>
  )
}
