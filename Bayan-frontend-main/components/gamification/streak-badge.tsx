'use client'

import { Flame } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'

type StreakBadgeProps = {
  days: number
  className?: string
}

export function StreakBadge({ days, className }: StreakBadgeProps) {
  const { t, language } = useLanguage()
  return (
    <div
      // data-testid rather than a class/text locator: the visible strings are
      // localised (the browser runs ar-SA under Playwright, and the English
      // labels these tests used to match on never render), and `animate-flame`
      // is an animation class that Tailwind can rename out from under them.
      data-testid="streak-badge"
      className={cn(
        'glass flex items-center gap-4 rounded-2xl p-5',
        className,
      )}
    >
      <div className="relative flex size-14 items-center justify-center rounded-full bg-gradient-to-b from-[var(--flame)] to-[var(--gold)] shadow-lg">
        <Flame className="animate-flame size-8 fill-white text-white" />
      </div>
      <div className="flex flex-col">
        <span className="flex items-baseline gap-1.5">
          <span
            data-testid="streak-days"
            className="font-heading text-3xl font-extrabold text-foreground glass-text-strong"
          >
            {days.toLocaleString(getIntlLocale(language))}
          </span>
          <span className="text-sm font-medium text-muted-foreground glass-text">{t('gamification.days')}</span>
        </span>
        <span className="text-sm font-medium text-flame">
          {t('gamification.reading_streak')}
        </span>
      </div>
    </div>
  )
}
