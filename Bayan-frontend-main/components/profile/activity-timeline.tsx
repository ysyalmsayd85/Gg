'use client'

import { motion } from 'framer-motion'
import { activityIcons, type ActivityItem, type ActivityType } from '@/lib/types/profile'
import { useLanguage } from '@/lib/hooks/use-language'

interface ActivityTimelineProps {
  activities: ActivityItem[]
}

const typeStyles: Record<ActivityType, { bg: string; text: string }> = {
  download: { bg: 'bg-primary/10', text: 'text-primary' },
  favorite: { bg: 'bg-destructive/10', text: 'text-destructive' },
  order: { bg: 'bg-[color:var(--chart-3)]/10', text: 'text-[color:var(--chart-3)]' },
  review: { bg: 'bg-[color:var(--chart-4)]/10', text: 'text-[color:var(--chart-4)]' },
  finished: { bg: 'bg-secondary/10', text: 'text-secondary' },
}

export function ActivityTimeline({ activities }: ActivityTimelineProps) {
  const { t } = useLanguage()
  return (
    <section aria-labelledby="activity-heading" className="space-y-4">
      <h2
        id="activity-heading"
        className="font-heading text-lg font-bold text-foreground"
      >
        {t('profile.activity_title')}
      </h2>

      <div className="glass rounded-2xl p-4 sm:p-5">
        <ol className="relative">
          {/* vertical line (RTL: sits on the right) */}
          <span
            aria-hidden="true"
            className="absolute bottom-4 start-[1.35rem] top-4 w-px bg-border"
          />

          {activities.map((activity, index) => {
            const Icon = activityIcons[activity.type]
            const style = typeStyles[activity.type]
            return (
              <motion.li
                key={activity.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  duration: 0.35,
                  delay: index * 0.07,
                  ease: 'easeOut',
                }}
                className="relative flex gap-3 pb-5 last:pb-0"
              >
                <div
                  className={`z-10 flex size-11 shrink-0 items-center justify-center rounded-full ${style.bg} ring-4 ring-card`}
                >
                  <Icon className={`size-5 ${style.text}`} />
                </div>
                <div className="min-w-0 flex-1 pt-1">
                  <p className="text-sm font-semibold leading-snug text-foreground text-pretty glass-text-strong">
                    {activity.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                    <span>{activity.meta}</span>
                    <span aria-hidden="true">•</span>
                    <span>{activity.time}</span>
                  </div>
                </div>
              </motion.li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
