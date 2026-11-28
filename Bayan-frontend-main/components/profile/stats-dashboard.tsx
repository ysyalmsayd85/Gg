'use client'

import { motion } from 'framer-motion'
import { useLanguage } from '@/lib/hooks/use-language'
import type { Stat } from '@/lib/types/profile'

interface StatsDashboardProps {
  stats: Stat[]
}

const accentClasses: Record<
  Stat['accent'],
  { text: string; bg: string; ring: string }
> = {
  primary: {
    text: 'text-primary',
    bg: 'bg-primary/10',
    ring: 'group-hover:ring-primary/30',
  },
  secondary: {
    text: 'text-secondary',
    bg: 'bg-secondary/10',
    ring: 'group-hover:ring-secondary/30',
  },
  chart2: {
    text: 'text-[color:var(--chart-2)]',
    bg: 'bg-[color:var(--chart-2)]/10',
    ring: 'group-hover:ring-[color:var(--chart-2)]/30',
  },
  chart3: {
    text: 'text-[color:var(--chart-3)]',
    bg: 'bg-[color:var(--chart-3)]/10',
    ring: 'group-hover:ring-[color:var(--chart-3)]/30',
  },
  chart4: {
    text: 'text-[color:var(--chart-4)]',
    bg: 'bg-[color:var(--chart-4)]/10',
    ring: 'group-hover:ring-[color:var(--chart-4)]/30',
  },
  chart5: {
    text: 'text-[color:var(--chart-5)]',
    bg: 'bg-[color:var(--chart-5)]/10',
    ring: 'group-hover:ring-[color:var(--chart-5)]/30',
  },
}

export function StatsDashboard({ stats }: StatsDashboardProps) {
  const { t } = useLanguage()
  return (
    <section aria-labelledby="stats-heading" className="space-y-4">
      <h2
        id="stats-heading"
        className="font-heading text-lg font-bold text-foreground"
      >
        {t('profile.overview')}
      </h2>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {stats.map((stat, index) => {
          const Icon = stat.icon
          const accent = accentClasses[stat.accent]
          return (
            <motion.div
              key={stat.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.35,
                delay: index * 0.06,
                ease: 'easeOut',
              }}
              className="group glass rounded-2xl p-4 ring-1 ring-transparent transition-all hover:-translate-y-0.5 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`flex size-11 items-center justify-center rounded-xl ${accent.bg} ${accent.ring} ring-2 ring-transparent transition-all`}
                >
                  <Icon className={`size-5 ${accent.text}`} />
                </div>
              </div>
              <div className="mt-3 space-y-1">
                <p
                  className={`font-heading font-extrabold leading-tight text-foreground glass-text-strong ${
                    stat.value.length > 8 ? 'text-base' : 'text-2xl'
                  }`}
                >
                  {stat.value}
                </p>
                <p className="text-sm font-semibold text-foreground/80">
                  {stat.label}
                </p>
                {stat.hint && (
                  <p className="text-xs text-muted-foreground glass-text">{stat.hint}</p>
                )}
              </div>
            </motion.div>
          )
        })}
      </div>
    </section>
  )
}
