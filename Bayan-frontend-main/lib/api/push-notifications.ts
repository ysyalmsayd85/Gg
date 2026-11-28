'use client'

import apiClient from './client'

export interface PushSubscriptionPayload {
  endpoint: string
  p256dh: string
  auth: string
}

async function subscribe(payload: PushSubscriptionPayload): Promise<void> {
  await apiClient.post('/users/me/notifications/push/subscribe', payload)
}

async function unsubscribe(endpoint: string): Promise<void> {
  await apiClient.delete('/users/me/notifications/push/subscribe', { data: { endpoint } })
}

export const pushNotificationsApi = {
  subscribe,
  unsubscribe,
}