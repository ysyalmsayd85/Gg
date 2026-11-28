'use client'

import { motion } from 'framer-motion'
import { CalendarClock, PartyPopper, CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { Card, CardContent, CardFooter } from '@/components/ui/card'

// FP-8.3: the shared challenge shape. It previously lived on the orphaned
// challenges screen (a local-only create-challenge form with no backend
// contract, which nothing mounted) — that screen is no longer in the bundle,
// so the type moved here, next to the only component that uses it.
export interface Challenge {
  id: string
  type: 'daily' | 'weekly' | 'monthly' | 'yearly'
  title: string
  description: string
  icon: string
  progress: number
  target: number
  unit: string
  deadline: string
  endDate?: string
  completedDate?: string | null
}

function formatDate(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(date))
}

export function ReadingChallengeCard({
  challenge,
}: {
  challenge: Challenge
}) {
  const { t, language } = useLanguage()
  const locale = getIntlLocale(language)
  const pct = challenge.target > 0 ? Math.min(challenge.progress / challenge.target, 1) : 0
  const percent = Math.round(pct * 100)
  const isComplete = !!challenge.completedDate || challenge.progress >= challenge.target

  return (
    <motion.article
      variants={{
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0 },
      }}
    >
      <Card className={cn(
        'glass relative overflow-hidden',
        isComplete && 'shadow-[0_0_0_1px_rgba(5,150,105,0.25)]',
      )}>
        <CardContent>
      {isComplete && (
        <div className="absolute -left-8 -top-8 size-24 rounded-full" style={{ background: 'radial-gradient(ellipse 100px 100px at 50% 50%, color-mix(in oklch, var(--secondary) 25%, transparent) 0%, transparent 60%)' }} />
      )}

      <header className="flex items-start justify-between gap-3">
        <div>
          <h4 className="font-heading text-base font-bold text-foreground glass-text-strong">
            {challenge.title}
          </h4>
          <p className="mt-1 text-xs text-muted-foreground glass-text">
            {challenge.description}
          </p>
        </div>
        {isComplete ? (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-secondary/10 px-2.5 py-1 text-xs font-bold text-secondary">
            <CheckCircle2 className="size-3.5" />
            {t('gamification.completed')}
          </span>
        ) : (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
            <CalendarClock className="size-3.5" />
            {formatDate(challenge.deadline, locale)}
          </span>
        )}
      </header>
      </CardContent>

      <CardFooter>
      <div className="mt-4 w-full">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-foreground">
            {t('gamification.progress_format', { progress: challenge.progress.toLocaleString(locale), target: challenge.target.toLocaleString(locale), unit: challenge.unit })}
          </span>
          <span className="font-heading font-bold text-secondary">
            {t('gamification.percent_format', { value: percent.toLocaleString(locale) })}
          </span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-muted">
          <motion.div
            initial={{ width: 0 }}
            whileInView={{ width: `${percent}%` }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: 'easeOut' }}
            className={cn(
              'h-full rounded-full',
              isComplete
                ? 'bg-secondary'
                : 'bg-gradient-to-l from-primary to-secondary',
            )}
          />
        </div>
      </div>
      </CardFooter>

      {isComplete && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4, type: 'spring', stiffness: 200 }}
          className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-secondary/10 py-2.5 text-sm font-bold text-secondary"
        >
          <PartyPopper className="size-4" />
          {t('gamification.challenge_complete')}
        </motion.div>
      )}
      </Card>
    </motion.article>
  )
}
