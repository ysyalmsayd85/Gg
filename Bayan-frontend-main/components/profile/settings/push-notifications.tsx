'use client'

import { useState, useEffect, useCallback } from 'react'
import { BellRing } from 'lucide-react'
import { SettingsSection, Row } from './shared'
import { Toggle } from '@/components/ui/toggle'
import { VAPID_PUBLIC_KEY } from '@/lib/api/constants'
import { pushNotificationsApi } from '@/lib/api/push-notifications'
import { useLanguage } from '@/lib/hooks/use-language'

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  )
}

export function PushNotificationsSection({ showToast }: { showToast: (msg: string) => void }) {
  const { t } = useLanguage()
  const [enabled, setEnabled] = useState(false)
  const [loading, setLoading] = useState(false)
  const [supported] = useState<boolean>(() => isPushSupported())

  useEffect(() => {
    if (!supported) return
    let cancelled = false
    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => {
        if (!cancelled) setEnabled(!!subscription)
      })
      .catch(() => {
        if (!cancelled) setEnabled(false)
      })
    return () => {
      cancelled = true
    }
  }, [supported])

  const enable = useCallback(async () => {
    if (!supported) return
    if (!VAPID_PUBLIC_KEY) {
      showToast(t('settings.push_not_configured'))
      return
    }
    setLoading(true)
    try {
      let permission = Notification.permission
      if (permission === 'default') {
        permission = await Notification.requestPermission()
      }
      if (permission !== 'granted') {
        showToast(t('settings.push_permission_denied'))
        return
      }

      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      })

      await pushNotificationsApi.subscribe({
        endpoint: subscription.endpoint,
        p256dh: subscription.toJSON().keys?.p256dh ?? '',
        auth: subscription.toJSON().keys?.auth ?? '',
      })
      setEnabled(true)
    } catch {
      showToast(t('settings.push_error'))
    } finally {
      setLoading(false)
    }
  }, [supported, showToast, t])

  const disable = useCallback(async () => {
    if (!supported) return
    setLoading(true)
    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      const endpoint = subscription?.endpoint
      if (subscription) {
        await subscription.unsubscribe()
      }
      if (endpoint) {
        try {
          await pushNotificationsApi.unsubscribe(endpoint)
        } catch {
          // Local unsubscribe succeeded; best-effort server cleanup.
        }
      }
      setEnabled(false)
    } catch {
      showToast(t('settings.push_error'))
    } finally {
      setLoading(false)
    }
  }, [supported, showToast, t])

  return (
    <SettingsSection icon={BellRing} title={t('settings.push_notifications')}>
      <Row
        title={t('settings.browser_notifications')}
        description={t('settings.browser_notifications_hint')}
        control={
          <Toggle
            label={t('settings.browser_notifications')}
            checked={supported ? enabled : false}
            onChange={loading ? () => {} : (v) => (v ? enable() : disable())}
          />
        }
      />
    </SettingsSection>
  )
}