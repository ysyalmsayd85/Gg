'use client'

import { useState, useEffect } from 'react'
import { Modal, Row } from './shared'
import { Toggle } from '@/components/ui/toggle'
import { accountApi } from '@/lib/api/account'
import { useLanguage } from '@/lib/hooks/use-language'

interface Props {
  open: boolean
  onClose: () => void
}

export function ReadingHistoryModal({ open, onClose }: Props) {
  const { t } = useLanguage()
  const [saveReadingHistory, setSaveReadingHistory] = useState(true)
  const [useRecommendations, setUseRecommendations] = useState(true)
  const [showActivity, setShowActivity] = useState(false)

  useEffect(() => {
    if (open) {
      accountApi.getPreferences()
        .then((res) => {
          const prefs = res?.data?.prefs || {}
          if (prefs.save_reading_history !== undefined) setSaveReadingHistory(!!prefs.save_reading_history)
          if (prefs.use_recommendations !== undefined) setUseRecommendations(!!prefs.use_recommendations)
          if (prefs.show_activity !== undefined) setShowActivity(!!prefs.show_activity)
        })
        .catch(() => {})
    }
  }, [open])

  return (
    <Modal open={open} onClose={onClose} title={t('settings.reading_history')}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">{t('settings.reading_history_control')}</p>
        <Row
          title={t('settings.save_reading_history')}
          control={
            <Toggle
              label={t('settings.save_reading_history')}
              checked={saveReadingHistory}
              onChange={async (v) => {
                setSaveReadingHistory(v)
                try {
                  await accountApi.updatePreferences({ prefs: { save_reading_history: v } })
                } catch {
                  setSaveReadingHistory(!v)
                }
              }}
            />
          }
        />
        <Row
          title={t('settings.use_for_recommendations')}
          control={
            <Toggle
              label={t('settings.use_for_recommendations')}
              checked={useRecommendations}
              onChange={async (v) => {
                setUseRecommendations(v)
                try {
                  await accountApi.updatePreferences({ prefs: { use_recommendations: v } })
                } catch {
                  setUseRecommendations(!v)
                }
              }}
            />
          }
        />
        <Row
          title={t('settings.show_activity')}
          control={
            <Toggle
              label={t('settings.show_activity')}
              checked={showActivity}
              onChange={async (v) => {
                setShowActivity(v)
                try {
                  await accountApi.updatePreferences({ prefs: { show_activity: v } })
                } catch {
                  setShowActivity(!v)
                }
              }}
            />
          }
        />
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-accent py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-accent/80"
        >
          {t('settings.close')}
        </button>
      </div>
    </Modal>
  )
}
