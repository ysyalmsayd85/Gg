'use client'

import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { BellOff, CheckCheck, ChevronRight, Settings2 } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import {
  dateGroupLabels,
  dateGroupOrder,
  type AppNotification,
  type DateGroup,
} from '@/lib/types/notifications'
import { NotificationCard } from './notification-card'
import { NotificationPreferences } from './notification-preferences'
import { EmptyState } from '@/components/ui/empty-state'

interface NotificationsScreenProps {
  notifications?: AppNotification[]
  onBack?: () => void
  /** Persists a single read (e.g. useNotifications().markAsRead). */
  onMarkRead?: (id: string) => void
  /** Persists mark-all-read (e.g. useNotifications().markAllAsRead). */
  onMarkAllRead?: () => void
  /** Persists dismissal/removal (e.g. useNotifications().dismissNotification). */
  onDismiss?: (id: string) => void
}

export function NotificationsScreen({
  notifications = [],
  onBack,
  onMarkRead,
  onMarkAllRead,
  onDismiss,
}: NotificationsScreenProps) {
  const { t } = useLanguage()
  const [items, setItems] = useState(notifications)
  const [prefsOpen, setPrefsOpen] = useState(false)
  // Keep the local snapshot in step with the parent's data so poll refreshes
  // and post-failure rollbacks (server truth) flow back into the UI.
  const [syncedProp, setSyncedProp] = useState(notifications)
  if (notifications !== syncedProp) {
    setSyncedProp(notifications)
    setItems(notifications)
  }

  const unreadCount = items.filter((n) => !n.read).length

  const grouped = useMemo(() => {
    const map: Record<DateGroup, AppNotification[]> = {
      today: [],
      yesterday: [],
      thisWeek: [],
      earlier: [],
    }
    for (const n of items) map[n.group].push(n)
    return map
  }, [items])

  function dismiss(id: string) {
    setItems((list) => list.filter((n) => n.id !== id))
    onDismiss?.(id)
  }
  function markRead(id: string) {
    setItems((list) =>
      list.map((n) => (n.id === id ? { ...n, read: true } : n)),
    )
    onMarkRead?.(id)
  }
  function markAllRead() {
    setItems((list) => list.map((n) => ({ ...n, read: true })))
    onMarkAllRead?.()
  }

  const isEmpty = items.length === 0

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={t('common.back')}
            className="flex size-9 items-center justify-center rounded-full glass text-foreground transition-colors hover:bg-accent"
          >
            <ChevronRight className="size-5" />
          </button>
        )}
        <div className="flex flex-1 items-center gap-2">
          <h1 className="font-heading text-xl font-extrabold text-foreground sm:text-2xl">
            {t('notifications.title')}
          </h1>
          {unreadCount > 0 && (
            <span className="rounded-full bg-primary/12 px-2 py-0.5 text-xs font-bold text-primary">
              {t('notifications.new_count', { count: unreadCount })}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setPrefsOpen(true)}
          aria-label={t('notifications.preferences_title')}
          className="flex size-9 items-center justify-center rounded-full glass text-foreground transition-colors hover:bg-accent"
        >
          <Settings2 className="size-5" />
        </button>
      </div>

      {/* Mark all as read */}
      {!isEmpty && (
        <div className="flex justify-start">
          <button
            type="button"
            onClick={markAllRead}
            disabled={unreadCount === 0}
            className="flex items-center gap-1.5 rounded-full glass px-3.5 py-2 text-xs font-bold text-primary transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:text-muted-foreground disabled:opacity-70"
          >
            <CheckCheck className="size-4" />
            {t('notifications.mark_all_read')}
          </button>
        </div>
      )}

      {/* Empty state */}
      {isEmpty ? (
        <div className="glass rounded-3xl">
          <EmptyState
            icon={<BellOff className="size-8" />}
            title={t('notifications.empty')}
            description={t('notifications.empty_desc')}
          />
        </div>
      ) : (
        <div className="space-y-6">
          {dateGroupOrder.map((group) => {
            const list = grouped[group]
            if (list.length === 0) return null
            return (
              <section key={group}>
                <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  {t(dateGroupLabels[group])}
                </h2>
                <motion.ul
                  className="space-y-2.5"
                  initial="hidden"
                  animate="visible"
                  variants={{
                    visible: { transition: { staggerChildren: 0.06 } },
                  }}
                >
                  <AnimatePresence initial={false}>
                    {list.map((n) => (
                      <motion.li
                        key={n.id}
                        layout
                        variants={{
                          hidden: { opacity: 0, y: 14 },
                          visible: { opacity: 1, y: 0 },
                        }}
                        exit={{
                          opacity: 0,
                          height: 0,
                          marginBottom: 0,
                          transition: { duration: 0.2 },
                        }}
                        transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                      >
                        <NotificationCard
                          notification={n}
                          onDismiss={dismiss}
                          onRead={markRead}
                        />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </motion.ul>
              </section>
            )
          })}

          {/* hint */}
          <p className="pt-1 text-center text-xs text-muted-foreground">
            {t('notifications.swipe_hint')}
          </p>
        </div>
      )}

      {/* Preferences modal */}
      <NotificationPreferences
        asModal
        open={prefsOpen}
        onClose={() => setPrefsOpen(false)}
      />
    </div>
  )
}


