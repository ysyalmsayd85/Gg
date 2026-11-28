'use client'

import { useState } from 'react'
import {
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from 'framer-motion'
import { Trash2 } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import {
  notificationTypeMeta,
  type AppNotification,
} from '@/lib/types/notifications'

const accentClasses: Record<
  string,
  { bg: string; text: string }
> = {
  primary: { bg: 'bg-primary/10', text: 'text-primary' },
  secondary: { bg: 'bg-secondary/10', text: 'text-secondary' },
  chart3: { bg: 'bg-chart-3/10', text: 'text-chart-3' },
  chart4: { bg: 'bg-chart-4/10', text: 'text-chart-4' },
  chart5: { bg: 'bg-chart-5/10', text: 'text-chart-5' },
}

interface NotificationCardProps {
  notification: AppNotification
  onDismiss: (id: string) => void
  onRead?: (id: string) => void
}

export function NotificationCard({
  notification,
  onDismiss,
  onRead,
}: NotificationCardProps) {
  const { t } = useLanguage()
  const meta = notificationTypeMeta[notification.type]
  const Icon = meta.icon
  const accent = accentClasses[meta.accent] ?? accentClasses.primary

  const x = useMotionValue(0)
  const [dragging, setDragging] = useState(false)

  // reveal the delete indicator as the card is dragged either direction
  const revealOpacity = useTransform(
    x,
    [-120, -40, 0, 40, 120],
    [1, 0.4, 0, 0.4, 1],
  )
  const cardOpacity = useTransform(x, [-160, 0, 160], [0.35, 1, 0.35])

  function handleDragEnd(_: unknown, info: PanInfo) {
    setDragging(false)
    const threshold = 110
    if (Math.abs(info.offset.x) > threshold || Math.abs(info.velocity.x) > 500) {
      onDismiss(notification.id)
    }
  }

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {/* dismiss indicator behind the card */}
      <motion.div
        style={{ opacity: revealOpacity }}
        className="absolute inset-0 flex items-center justify-between rounded-2xl bg-destructive/12 px-5"
        aria-hidden="true"
      >
        <span className="flex items-center gap-1.5 text-xs font-bold text-destructive">
          <Trash2 className="size-4" />
          {t('common.delete')}
        </span>
        <span className="flex items-center gap-1.5 text-xs font-bold text-destructive">
          {t('common.delete')}
          <Trash2 className="size-4" />
        </span>
      </motion.div>

      <motion.article
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.7}
        style={{ x, opacity: cardOpacity }}
        onDragStart={() => setDragging(true)}
        onDragEnd={handleDragEnd}
        onClick={() => {
          if (!dragging && !notification.read) onRead?.(notification.id)
        }}
        whileTap={{ cursor: 'grabbing' }}
        className={`relative flex cursor-grab items-start gap-3 rounded-2xl p-4 ${
          notification.read ? 'glass' : 'glass-strong'
        }`}
      >
        {/* type icon */}
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${accent.bg} ${accent.text}`}
        >
          <Icon className="size-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-bold text-foreground text-pretty glass-text-strong">
              {notification.title}
            </h4>
            {/* unread dot */}
            {!notification.read && (
              <span
                className="mt-1 size-2 shrink-0 rounded-full bg-primary"
                aria-label={t('notifications.unread')}
              />
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty glass-text">
            {notification.description}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`rounded-md px-1.5 py-0.5 text-[0.65rem] font-semibold ${accent.bg} ${accent.text}`}
            >
              {t(meta.label)}
            </span>
            <span className="text-[0.7rem] text-muted-foreground glass-text">
              {notification.time}
            </span>
          </div>
        </div>
      </motion.article>
    </div>
  )
}
