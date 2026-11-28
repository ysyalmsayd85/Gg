'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Settings2, X, Bell, BookCheck, PackageCheck, Sparkles, BellRing, Tag, MessageSquareText, Star } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { Toggle } from '@/components/ui/toggle'
import { notificationsApi } from '@/lib/api/notifications'
import type {
  NotificationPreference,
} from '@/lib/types/notifications'

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Bell, BookCheck, PackageCheck, Sparkles, BellRing, Tag, MessageSquareText, Star, Settings2,
}

function getIcon(name: string) {
  return iconMap[name] || Bell
}

/* ---------- Preferences list (reusable section body) ---------- */

function PreferencesList({
  prefs,
  onToggle,
}: {
  prefs: NotificationPreference[]
  onToggle: (id: string, v: boolean) => void
}) {
  return (
    <div className="space-y-1">
      {prefs.map((pref) => {
        const Icon = getIcon(pref.icon)
        return (
          <div
            key={pref.id}
            className="flex items-center justify-between gap-3 rounded-xl px-1 py-2.5"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground glass-text-strong">
                  {pref.label}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground text-pretty glass-text">
                  {pref.description}
                </p>
              </div>
            </div>
            <Toggle
              label={pref.label}
              checked={pref.enabled}
              onChange={(v) => onToggle(pref.id, v)}
            />
          </div>
        )
      })}
    </div>
  )
}

/* ---------- Inline section ---------- */

interface NotificationPreferencesProps {
  preferences?: NotificationPreference[]
  /** render as a modal dialog instead of an inline section */
  asModal?: boolean
  open?: boolean
  onClose?: () => void
}

export function NotificationPreferences({
  preferences: initialPreferences,
  asModal = false,
  open = false,
  onClose,
}: NotificationPreferencesProps) {
  const { t } = useLanguage()
  const [prefs, setPrefs] = useState<NotificationPreference[]>(initialPreferences || [])
  const [loading, setLoading] = useState(!initialPreferences)

  useEffect(() => {
    if (!open || initialPreferences) return
    let cancelled = false
    setLoading(true)
    notificationsApi.getPreferences()
      .then((res) => {
        if (!cancelled) {
          setPrefs(res || [])
          setLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [open, initialPreferences])

  async function toggle(id: string, v: boolean) {
    setPrefs((list) =>
      list.map((p) => (p.id === id ? { ...p, enabled: v } : p)),
    )
    try {
      await notificationsApi.updatePreference(id, v)
    } catch {
      setPrefs((list) =>
        list.map((p) => (p.id === id ? { ...p, enabled: !v } : p)),
      )
    }
  }

  const header = (
    <div className="mb-3 flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Settings2 className="size-4" />
      </span>
      <div>
        <h3 className="font-heading text-sm font-bold text-foreground glass-text-strong">
          {t('notifications.preferences_title')}
        </h3>
        <p className="text-xs text-muted-foreground glass-text">
          {t('notifications.preferences_desc')}
        </p>
      </div>
    </div>
  )

  if (!asModal) {
    return (
      <section className="glass rounded-2xl p-4 sm:p-5">
        {header}
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="size-6 animate-spin rounded-full border-2 border-secondary border-t-transparent" />
          </div>
        ) : (
          <PreferencesList prefs={prefs} onToggle={toggle} />
        )}
      </section>
    )
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* backdrop */}
          <motion.button
            type="button"
            aria-label={t('common.close')}
            onClick={onClose}
            className="absolute inset-0 bg-foreground/40 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('notifications.preferences_title')}
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className="glass-strong relative z-10 w-full max-w-md rounded-3xl p-5"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="absolute left-4 top-4 flex size-8 items-center justify-center rounded-full bg-accent/60 text-foreground transition-colors hover:bg-accent"
            >
              <X className="size-4" />
            </button>
            {header}
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="size-6 animate-spin rounded-full border-2 border-secondary border-t-transparent" />
              </div>
            ) : (
              <PreferencesList prefs={prefs} onToggle={toggle} />
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
