'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  BookOpen,
  PenLine,
  Sun,
  Library,
  Trophy,
  Heart,
  Lock,
  type LucideIcon,
} from 'lucide-react'
export interface Achievement {
  id: string
  icon: string
  name: string
  description: string
  unlocked: boolean
  progress: number
  total: number
}
import { ConfettiBurst } from './confetti-burst'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { Card, CardContent, CardFooter } from '@/components/ui/card'

const ICONS: Record<string, LucideIcon> = {
  book: BookOpen,
  pen: PenLine,
  sun: Sun,
  library: Library,
  trophy: Trophy,
  heart: Heart,
}

export function AchievementCard({
  achievement,
}: {
  achievement: Achievement
}) {
  const { t, language } = useLanguage()
  const Icon = ICONS[achievement.icon] ?? Trophy
  const pct = Math.min(achievement.progress / achievement.total, 1) * 100
  const [celebrate, setCelebrate] = useState(false)

  const unlocked = achievement.unlocked

  function handleClick() {
    if (!unlocked) return
    setCelebrate(true)
    setTimeout(() => setCelebrate(false), 1100)
  }

  return (
    <motion.div
      // See streak-badge.tsx: the section has no heading, and the card text is
      // localised, so there is nothing else stable to select on.
      data-testid="achievement-card"
      data-achievement-key={achievement.id}
      data-unlocked={unlocked ? 'true' : 'false'}
      variants={{
        hidden: { opacity: 0, y: 20, scale: 0.96 },
        show: { opacity: 1, y: 0, scale: 1 },
      }}
      whileHover={unlocked ? { y: -4 } : undefined}
      onClick={handleClick}
      className={cn(
        'text-center transition-shadow duration-300',
        // Locked cards used to be dimmed with `opacity-80`, which also faded
        // the title to 3.62:1 against the card surface (WCAG AA needs 4.5:1 for
        // 16px bold). The locked state is already conveyed by the grayscale,
        // muted icon tile, so drop the blanket opacity instead.
        unlocked ? 'cursor-pointer' : 'grayscale',
      )}
    >
      <Card className={cn(
        'glass relative overflow-hidden',
        unlocked && 'shadow-[0_0_0_1px_rgba(29,78,216,0.15),0_12px_36px_rgba(29,78,216,0.18)]',
      )}>
      <AnimatePresence>{celebrate && <ConfettiBurst />}</AnimatePresence>

      <CardContent>
      {!unlocked && (
        <span
          data-testid="achievement-locked"
          className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground glass-text"
        >
          <Lock className="size-3" />
          {t('gamification.locked')}
        </span>
      )}

      <div
        className={cn(
          'mx-auto flex size-16 items-center justify-center rounded-2xl transition-all duration-300',
          unlocked
            ? 'bg-gradient-to-br from-primary to-secondary text-white shadow-lg shadow-primary/30'
            : 'bg-muted text-muted-foreground grayscale',
        )}
      >
        <motion.span
          animate={celebrate ? { scale: [1, 1.3, 1], rotate: [0, -10, 10, 0] } : {}}
          transition={{ duration: 0.6 }}
        >
          <Icon className="size-8" />
        </motion.span>
      </div>

      <h4
        data-testid="achievement-title"
        className={cn(
          'mt-3 font-heading text-base font-bold text-foreground',
          !unlocked && 'opacity-90',
        )}
      >
        {achievement.name}
      </h4>
      <p className="mt-1 text-xs text-muted-foreground">
        {achievement.description}
      </p>
      </CardContent>

      <CardFooter>
      <div className="mt-4 w-full">
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <motion.div
            initial={{ width: 0 }}
            whileInView={{ width: `${pct}%` }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className={cn(
              'h-full rounded-full',
              unlocked
                ? 'bg-gradient-to-l from-primary to-secondary'
                : 'bg-muted-foreground/40',
            )}
          />
        </div>
        <span className="mt-1.5 block text-xs tabular-nums text-muted-foreground">
          {t('gamification.progress', { progress: achievement.progress.toLocaleString(getIntlLocale(language)), total: achievement.total.toLocaleString(getIntlLocale(language)) })}
        </span>
      </div>
      </CardFooter>
      </Card>
    </motion.div>
  )
}
