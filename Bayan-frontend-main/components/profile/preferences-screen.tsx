'use client'

import { useState, useEffect, useCallback } from 'react'
import { Save, Check } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { accountApi } from '@/lib/api/account'
import { BackButton } from './settings/shared'

interface PreferencesScreenProps {
  onBack: () => void
}

export function PreferencesScreen({ onBack }: PreferencesScreenProps) {
  const { t } = useLanguage()
  const [prefs, setPrefs] = useState<Record<string, unknown>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string>()

  useEffect(() => {
    let cancelled = false
    accountApi.getPreferences()
      .then((res) => {
        if (!cancelled) setPrefs(res.data.prefs ?? {})
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message ?? 'Failed to load preferences')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  const handleToggle = useCallback((key: string) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }))
    setSaved(false)
  }, [])

  const handleSave = useCallback(async () => {
    setSaving(true)
    setError(undefined)
    try {
      await accountApi.updatePreferences({ prefs })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save preferences')
    } finally {
      setSaving(false)
    }
  }, [prefs])

  const toggleKeys = [
    { key: 'reading_history', label: t('settings.reading_history'), desc: t('settings.reading_history_control') },
    { key: 'usage_data', label: t('settings.allow_usage_data'), desc: t('settings.data_usage') },
    { key: 'personalized_ads', label: t('settings.personalized_ads'), desc: '' },
    { key: 'share_reading', label: t('settings.share_reading_data'), desc: '' },
    { key: 'save_history', label: t('settings.save_reading_history'), desc: '' },
    { key: 'use_recommendations', label: t('settings.use_for_recommendations'), desc: '' },
    { key: 'show_activity', label: t('settings.show_activity'), desc: '' },
  ]

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 pb-28 pt-8 sm:px-6">
      <header className="mb-8 flex items-center gap-3">
        <BackButton onClick={onBack} label={t('common.back')} />
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t('settings.preferences')}</h1>
          <p className="text-sm text-muted-foreground">{t('settings.preferences_subtitle')}</p>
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
        <p className="mb-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</p>
      )}

      {!loading && (
        <div className="space-y-3">
          {toggleKeys.map(({ key, label, desc }) => (
            <button
              key={key}
              type="button"
              onClick={() => handleToggle(key)}
              className="glass flex w-full items-center justify-between rounded-xl p-4 text-right transition-all hover:-translate-y-0.5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground glass-text-strong">{label}</p>
                {desc && <p className="mt-0.5 text-xs text-muted-foreground glass-text">{desc}</p>}
              </div>
              <span
                className={`ml-3 inline-flex size-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                  prefs[key] ? 'bg-secondary text-secondary-foreground' : 'bg-muted text-muted-foreground'
                }`}
              >
                {prefs[key] ? <Check className="size-3.5" /> : <span className="size-2.5 rounded-full bg-muted-foreground/30" />}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="mt-6">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || loading}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {saved ? <Check className="size-4" /> : <Save className="size-4" />}
          {saved ? t('settings.save') : saving ? t('common.loading') : t('settings.save_settings')}
        </button>
      </div>
    </main>
  )
}
