'use client'

import { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ChevronRight,
  Monitor,
  Smartphone,
  Laptop,
  Tablet,
  LogOut,
  MapPin,
  History,
  Check,
  X,
  Globe,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/lib/hooks/use-language'
import type { DeviceSession } from '@/lib/types/profile'
import { accountApi, type LoginHistoryEntry } from '@/lib/api/account'

interface SessionsScreenProps {
  sessions?: DeviceSession[]
  onBack?: () => void
  onRevokeSession?: (id: string) => Promise<void>
  onRevokeAllSessions?: () => Promise<void>
  loading?: boolean
  error?: string | null
}

const osIcon: Record<DeviceSession['os'], LucideIcon> = {
  windows: Monitor,
  macos: Laptop,
  linux: Monitor,
  ios: Smartphone,
  android: Tablet,
  unknown: Globe,
}

export function SessionsScreen({
  sessions: initialSessions = [],
  onBack,
  onRevokeSession,
  onRevokeAllSessions,
  loading = false,
  error = null,
}: SessionsScreenProps) {
  const [sessions, setSessions] = useState(initialSessions)
  const [loginHistory, setLoginHistory] = useState<LoginHistoryEntry[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const { t } = useLanguage()

  useEffect(() => {
    setHistoryLoading(true)
    accountApi.getLoginHistory()
      .then((res) => setLoginHistory(res.data.entries || []))
      .catch(() => {})
      .finally(() => setHistoryLoading(false))
  }, [])

  const revoke = async (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id))
    await onRevokeSession?.(id)
  }

  const logoutAll = async () => {
    setSessions((prev) => prev.filter((s) => s.current))
    await onRevokeAllSessions?.()
  }

  const otherCount = sessions.filter((s) => !s.current).length

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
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
        <div>
          <h1 className="font-heading text-xl font-extrabold text-foreground sm:text-2xl">
            {t('profile.sessions')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t('profile.sessions_subtitle')}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-10">
          <div className="size-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-6 text-center text-sm font-medium text-destructive"
        >
          <p>{t('profile.sessions_load_error')}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-2 text-xs font-semibold text-destructive underline underline-offset-2"
          >
            {t('common.retry')}
          </button>
        </div>
      ) : sessions.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground glass-text">
          {t('profile.no_other_sessions')}
        </p>
      ) : (
      <ul className="space-y-3">
        <AnimatePresence initial={false}>
          {sessions.map((session, index) => {
            const Icon = osIcon[session.os]
            return (
              <motion.li
                key={session.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -24, scale: 0.97 }}
                transition={{
                  duration: 0.3,
                  delay: index * 0.05,
                  ease: 'easeOut',
                }}
                className="glass flex items-center gap-4 rounded-2xl p-4"
              >
                <span
                  className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${
                    session.current
                      ? 'bg-secondary/15 text-secondary'
                      : 'bg-primary/10 text-primary'
                  }`}
                >
                  <Icon className="size-6" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-foreground glass-text-strong">
                      {session.browser}
                    </p>
                    {session.current && (
                      <span className="inline-flex items-center rounded-full bg-secondary/15 px-2 py-0.5 text-xs font-semibold text-secondary">
                        {t('profile.current_session')}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                    {session.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5" />
                        {session.location}
                      </span>
                    )}
                    {session.location && <span aria-hidden="true">•</span>}
                    <span>{session.lastActive}</span>
                  </div>
                </div>

                {!session.current && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => revoke(session.id)}
                    className="shrink-0 gap-1.5 rounded-lg border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <LogOut className="size-4" />
                    {t('auth.logout')}
                  </Button>
                )}
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
      )}

      <div className="glass-strong flex flex-col items-center justify-between gap-3 rounded-2xl p-4 sm:flex-row">
        <p className="text-sm text-muted-foreground text-pretty glass-text">
          {otherCount > 0
            ? t('profile.session_count', { count: otherCount })
            : t('profile.no_other_sessions')}
        </p>
        <Button
          variant="destructive"
          onClick={logoutAll}
          disabled={otherCount === 0}
          className="w-full gap-2 rounded-xl sm:w-auto"
        >
          <LogOut className="size-4" />
          {t('profile.logout_all')}
        </Button>
      </div>

      {/* Login History */}
      <div className="pt-6">
        <div className="mb-3 flex items-center gap-2">
          <History className="size-5 text-primary" />
          <h2 className="font-heading text-base font-bold text-foreground">
            {t('profile.login_history')}
          </h2>
        </div>
        <div className="glass rounded-2xl overflow-hidden">
          {historyLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="size-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          ) : loginHistory.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground glass-text">
              {t('profile.no_login_history')}
            </p>
          ) : (
            <div className="divide-y divide-border/40">
              {loginHistory.slice(0, 20).map((entry) => (
                <div key={entry.id} className="flex items-center gap-3 px-4 py-3">
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                    entry.success ? 'bg-secondary/15 text-secondary' : 'bg-destructive/10 text-destructive'
                  }`}>
                    {entry.success ? <Check className="size-4" /> : <X className="size-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-foreground glass-text-strong">
                      {entry.provider === 'email' ? t('profile.login_email') :
                       entry.provider === 'google' ? t('profile.login_google') :
                       entry.provider === 'telegram' ? t('profile.login_telegram') :
                       entry.provider}
                    </p>
                    <p className="text-xs text-muted-foreground glass-text">
                      {entry.ip_address || t('profile.unknown_ip')}
                      {entry.failure_reason ? ` — ${entry.failure_reason}` : ''}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground glass-text" dir="ltr">
                    {new Date(entry.attempted_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
