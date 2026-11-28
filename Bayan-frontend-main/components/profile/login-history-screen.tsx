'use client'

import { useState, useEffect } from 'react'
import { CheckCircle2, XCircle, Monitor, Smartphone, Globe } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { accountApi, type LoginHistoryEntry } from '@/lib/api/account'
import { BackButton } from './settings/shared'

interface LoginHistoryScreenProps {
  onBack: () => void
  entries?: LoginHistoryEntry[]
}

const providerIcons: Record<string, typeof Monitor> = {
  google: Globe,
  telegram: Smartphone,
  password: Monitor,
}

export function LoginHistoryScreen({ onBack, entries: initialEntries }: LoginHistoryScreenProps) {
  const { t, language } = useLanguage()
  const [entries, setEntries] = useState<LoginHistoryEntry[]>(initialEntries ?? [])
  const [loading, setLoading] = useState(!initialEntries)
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (initialEntries) return
    let cancelled = false
    accountApi.getLoginHistory()
      .then((res) => {
        if (!cancelled) setEntries(res.data.entries)
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message ?? 'Failed to load login history')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [initialEntries])

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 pb-28 pt-8 sm:px-6">
      <header className="mb-8 flex items-center gap-3">
        <BackButton onClick={onBack} label={t('common.back')} />
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t('settings.login_history')}</h1>
          <p className="text-sm text-muted-foreground">{t('settings.login_history_subtitle')}</p>
        </div>
      </header>

      {loading && (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</p>
      )}

      {!loading && !error && entries.length === 0 && (
        <p className="py-12 text-center text-sm text-muted-foreground">{t('settings.no_login_history')}</p>
      )}

      <ul className="space-y-2">
        {entries.map((entry) => {
          const Icon = providerIcons[entry.provider] || Globe
          return (
            <li key={entry.id} className="glass flex items-center gap-3 rounded-xl p-4">
              <Icon className="size-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {entry.success ? (
                    <CheckCircle2 className="size-4 shrink-0 text-secondary" />
                  ) : (
                    <XCircle className="size-4 shrink-0 text-destructive" />
                  )}
                  <span className="text-sm font-medium text-foreground glass-text-strong">
                    {entry.success ? t('settings.login_success') : t('settings.login_failed')}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground glass-text">
                  {entry.provider} {entry.ip_address ? `· ${entry.ip_address}` : ''}
                  {entry.failure_reason ? ` · ${entry.failure_reason}` : ''}
                </p>
              </div>
              <time className="shrink-0 text-xs text-muted-foreground glass-text">
                {new Date(entry.attempted_at).toLocaleString(getIntlLocale(language))}
              </time>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
