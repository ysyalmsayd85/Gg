'use client'

import { useState, useEffect } from 'react'
import { Bell } from 'lucide-react'
import { SettingsSection, Row } from './shared'
import { Toggle } from '@/components/ui/toggle'
import { notificationsApi } from '@/lib/api/notifications'
import { useLanguage } from '@/lib/hooks/use-language'

interface NotificationPrefs {
  newBooks: boolean
  orderUpdates: boolean
  readingReminders: boolean
  offers: boolean
}

export function NotificationPrefsSection({ showToast }: { showToast: (msg: string) => void }) {
  const { t } = useLanguage()
  const [notifications, setNotifications] = useState<NotificationPrefs>({
    newBooks: true,
    orderUpdates: true,
    readingReminders: false,
    offers: true,
  })

  useEffect(() => {
    notificationsApi.getPreferences()
      .then((res) => {
        const prefs = res || []
        const prefMap: NotificationPrefs = {
          newBooks: true,
          orderUpdates: true,
          readingReminders: false,
          offers: true,
        }
        prefs.forEach((p: { id: string; enabled: boolean }) => {
          if (p.id === 'book_available') prefMap.newBooks = p.enabled
          else if (p.id === 'order_updates') prefMap.orderUpdates = p.enabled
          else if (p.id === 'reading_reminders') prefMap.readingReminders = p.enabled
          else if (p.id === 'offers') prefMap.offers = p.enabled
        })
        setNotifications(prefMap)
      })
      .catch(() => {
        showToast(t('settings.load_error'))
      })
  }, [])

  return (
    <SettingsSection icon={Bell} title={t('settings.notifications')}>
      <Row
        title={t('settings.new_books')}
        description={t('settings.new_books_hint')}
        control={
          <Toggle
            label={t('settings.new_books')}
            checked={notifications.newBooks}
            onChange={async (v) => {
              setNotifications((p) => ({ ...p, newBooks: v }))
              try {
                await notificationsApi.updatePreference('book_available', v)
              } catch {
                setNotifications((p) => ({ ...p, newBooks: !v }))
              }
            }}
          />
        }
      />
      <Row
        title={t('settings.order_updates')}
        description={t('settings.order_updates_hint')}
        control={
          <Toggle
            label={t('settings.order_updates')}
            checked={notifications.orderUpdates}
            onChange={async (v) => {
              setNotifications((p) => ({ ...p, orderUpdates: v }))
              try {
                await notificationsApi.updatePreference('order_updates', v)
              } catch {
                setNotifications((p) => ({ ...p, orderUpdates: !v }))
              }
            }}
          />
        }
      />
      <Row
        title={t('settings.reading_reminder')}
        description={t('settings.reading_reminder_hint')}
        control={
          <Toggle
            label={t('settings.reading_reminder')}
            checked={notifications.readingReminders}
            onChange={async (v) => {
              setNotifications((p) => ({ ...p, readingReminders: v }))
              try {
                await notificationsApi.updatePreference('reading_reminders', v)
              } catch {
                setNotifications((p) => ({ ...p, readingReminders: !v }))
              }
            }}
          />
        }
      />
      <Row
        title={t('settings.offers')}
        description={t('settings.offers_hint')}
        control={
          <Toggle
            label={t('settings.offers')}
            checked={notifications.offers}
            onChange={async (v) => {
              setNotifications((p) => ({ ...p, offers: v }))
              try {
                await notificationsApi.updatePreference('offers', v)
              } catch {
                setNotifications((p) => ({ ...p, offers: !v }))
              }
            }}
          />
        }
      />
    </SettingsSection>
  )
}
