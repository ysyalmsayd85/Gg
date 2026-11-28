'use client'

import { useState, useEffect } from 'react'
import { Modal, Row } from './shared'
import { Toggle } from '@/components/ui/toggle'
import { accountApi } from '@/lib/api/account'
import { useLanguage } from '@/lib/hooks/use-language'

interface Props {
  open: boolean
  onClose: () => void
  showToast: (msg: string) => void
}

export function DataPermissionsModal({ open, onClose, showToast: _showToast }: Props) {
  const { t } = useLanguage()
  const [usageData, setUsageData] = useState(true)
  const [personalizedAds, setPersonalizedAds] = useState(false)
  const [shareReading, setShareReading] = useState(true)

  useEffect(() => {
    if (open) {
      accountApi.getPreferences()
        .then((res) => {
          const prefs = res?.data?.prefs || {}
          if (prefs.usage_data !== undefined) setUsageData(!!prefs.usage_data)
          if (prefs.personalized_ads !== undefined) setPersonalizedAds(!!prefs.personalized_ads)
          if (prefs.share_reading !== undefined) setShareReading(!!prefs.share_reading)
        })
        .catch(() => {})
    }
  }, [open])

  return (
    <Modal open={open} onClose={onClose} title={t('settings.data_permissions')}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">{t('settings.data_usage')}</p>
        <Row
          title={t('settings.allow_usage_data')}
          control={
            <Toggle
              label={t('settings.allow_usage_data')}
              checked={usageData}
              onChange={async (v) => {
                setUsageData(v)
                try {
                  await accountApi.updatePreferences({ prefs: { usage_data: v } })
                } catch {
                  setUsageData(!v)
                }
              }}
            />
          }
        />
        <Row
          title={t('settings.personalized_ads')}
          control={
            <Toggle
              label={t('settings.personalized_ads')}
              checked={personalizedAds}
              onChange={async (v) => {
                setPersonalizedAds(v)
                try {
                  await accountApi.updatePreferences({ prefs: { personalized_ads: v } })
                } catch {
                  setPersonalizedAds(!v)
                }
              }}
            />
          }
        />
        <Row
          title={t('settings.share_reading_data')}
          control={
            <Toggle
              label={t('settings.share_reading_data')}
              checked={shareReading}
              onChange={async (v) => {
                setShareReading(v)
                try {
                  await accountApi.updatePreferences({ prefs: { share_reading: v } })
                } catch {
                  setShareReading(!v)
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
