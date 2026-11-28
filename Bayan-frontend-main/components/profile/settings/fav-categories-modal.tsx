'use client'

import { useState, useEffect } from 'react'
import { Modal } from './shared'
import { accountApi } from '@/lib/api/account'
import { useLanguage } from '@/lib/hooks/use-language'

interface Props {
  open: boolean
  onClose: () => void
  showToast: (msg: string) => void
  showError: (msg: string) => void
}

const CATEGORY_KEYS = [
  'categories.ai',
  'categories.self_development',
  'categories.novels',
  'categories.science',
  'categories.history',
  'categories.philosophy',
  'categories.programming',
  'categories.business',
  'categories.health',
  'categories.religious',
]

export function FavCategoriesModal({ open, onClose, showToast, showError }: Props) {
  const { t } = useLanguage()
  const [saving, setSaving] = useState(false)
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])

  useEffect(() => {
    if (open) {
      accountApi.getPreferences()
        .then((res) => {
          const prefs = res?.data?.prefs || {}
          if (Array.isArray(prefs.fav_categories)) setSelectedCategories(prefs.fav_categories)
        })
        .catch(() => {})
    }
  }, [open])

  return (
    <Modal open={open} onClose={onClose} title={t('settings.fav_categories')}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">{t('settings.choose_categories')}</p>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_KEYS.map((key) => {
            const label = t(key)
            const isSelected = selectedCategories.includes(key)
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setSelectedCategories((prev) =>
                    isSelected ? prev.filter((c) => c !== key) : [...prev, key]
                  )
                }}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:bg-primary hover:text-primary-foreground'
                }`}
              >
                {label}
              </button>
            )
          })}
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-accent"
          >
            {t('settings.cancel')}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true)
              try {
                await accountApi.updatePreferences({ prefs: { fav_categories: selectedCategories } })
                showToast(t('settings.save'))
                onClose()
              } catch {
                showError(t('settings.save_error'))
              } finally {
                setSaving(false)
              }
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50"
          >
            {saving ? (
              <div className="size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
            ) : (
              t('settings.save')
            )}
          </button>
        </div>
      </div>
    </Modal>
  )
}
