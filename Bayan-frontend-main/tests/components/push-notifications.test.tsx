import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const t = (k: string, params?: Record<string, unknown>) =>
  params ? `${k}:${JSON.stringify(params)}` : k

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

const pushSubscribe = vi.fn()
const pushUnsubscribe = vi.fn()
vi.mock('@/lib/api/push-notifications', () => ({
  pushNotificationsApi: {
    subscribe: (...a: unknown[]) => pushSubscribe(...a),
    unsubscribe: (...a: unknown[]) => pushUnsubscribe(...a),
  },
}))

let vapidKey = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U'
vi.mock('@/lib/api/constants', () => ({
  get VAPID_PUBLIC_KEY() {
    return vapidKey
  },
}))

import { PushNotificationsSection } from '@/components/profile/settings/push-notifications'

const subscription = {
  endpoint: 'https://push.example/abc',
  // real PushSubscription.toJSON() nests the key pair under `keys`
  toJSON: () => ({ keys: { p256dh: 'p256dh-key', auth: 'auth-key' } }),
  unsubscribe: vi.fn().mockResolvedValue(true),
}

/** Installs a fake PushManager-backed service worker registration. */
function installPush({ permission = 'granted', existing = null as unknown } = {}) {
  const getSubscription = vi.fn().mockResolvedValue(existing)
  const ready = Promise.resolve({
    pushManager: { getSubscription, subscribe: vi.fn().mockResolvedValue(subscription) },
  })
  // the component probes `'PushManager' in window` but reads `navigator.serviceWorker`
  Object.assign(navigator, { serviceWorker: { ready } })
  Object.assign(window, { PushManager: function PushManager() {} })
  Object.assign(globalThis, {
    Notification: Object.assign(
      vi.fn().mockImplementation(() => ({ permission })),
      { permission, requestPermission: vi.fn().mockResolvedValue(permission) },
    ),
  })
  return { getSubscription }
}

function removePush() {
  // @ts-expect-error deliberate teardown of the fake globals
  delete navigator.serviceWorker
  // @ts-expect-error deliberate teardown of the fake globals
  delete window.PushManager
  // @ts-expect-error deliberate teardown of the fake globals
  delete globalThis.Notification
}

const toggle = () => screen.getByRole('switch', { name: 'settings.browser_notifications' })

beforeEach(() => {
  vi.clearAllMocks()
  vapidKey = 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U'
})

afterEach(() => {
  removePush()
})

describe('PushNotificationsSection', () => {
  it('renders the section with its row and an off toggle', () => {
    installPush()
    render(<PushNotificationsSection showToast={vi.fn()} />)
    expect(screen.getByText('settings.push_notifications')).toBeTruthy()
    expect(screen.getByText('settings.browser_notifications')).toBeTruthy()
    expect(toggle()).toHaveAttribute('aria-checked', 'false')
  })

  it('reflects an already-subscribed browser as enabled on mount', async () => {
    installPush({ existing: subscription })
    render(<PushNotificationsSection showToast={vi.fn()} />)
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-checked', 'true'))
  })

  it('stays off and does not touch PushManager when the browser lacks support', async () => {
    // no installPush(): navigator has neither serviceWorker nor PushManager
    const showToast = vi.fn()
    render(<PushNotificationsSection showToast={showToast} />)
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-checked', 'false'))
    fireEvent.click(toggle())
    expect(pushSubscribe).not.toHaveBeenCalled()
  })

  it('subscribes through the push manager and registers the endpoint server-side', async () => {
    const { getSubscription } = installPush({ permission: 'granted' })
    getSubscription.mockResolvedValue(null)
    pushSubscribe.mockResolvedValue({ data: {} })
    render(<PushNotificationsSection showToast={vi.fn()} />)
    await waitFor(() => expect(getSubscription).toHaveBeenCalled())
    fireEvent.click(toggle())
    await waitFor(() =>
      expect(pushSubscribe).toHaveBeenCalledWith({
        endpoint: 'https://push.example/abc',
        p256dh: 'p256dh-key',
        auth: 'auth-key',
      }),
    )
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-checked', 'true'))
  })

  it('requests permission when it has not been decided yet', async () => {
    const { getSubscription } = installPush({ permission: 'default' })
    getSubscription.mockResolvedValue(null)
    ;(globalThis.Notification as unknown as { requestPermission: ReturnType<typeof vi.fn> }).requestPermission =
      vi.fn().mockResolvedValue('granted')
    pushSubscribe.mockResolvedValue({ data: {} })
    render(<PushNotificationsSection showToast={vi.fn()} />)
    await waitFor(() => expect(getSubscription).toHaveBeenCalled())
    fireEvent.click(toggle())
    await waitFor(() =>
      expect((globalThis.Notification as unknown as { requestPermission: ReturnType<typeof vi.fn> })
        .requestPermission).toHaveBeenCalled(),
    )
  })

  it('surfaces a denial instead of subscribing', async () => {
    installPush({ permission: 'denied' })
    const showToast = vi.fn()
    render(<PushNotificationsSection showToast={showToast} />)
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-checked', 'false'))
    fireEvent.click(toggle())
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith('settings.push_permission_denied'),
    )
    expect(pushSubscribe).not.toHaveBeenCalled()
  })

  it('warns when no VAPID public key is configured', async () => {
    vapidKey = ''
    installPush()
    const showToast = vi.fn()
    render(<PushNotificationsSection showToast={showToast} />)
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-checked', 'false'))
    fireEvent.click(toggle())
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('settings.push_not_configured'))
    expect(pushSubscribe).not.toHaveBeenCalled()
  })

  it('surfaces a subscription failure and stays off', async () => {
    installPush()
    const showToast = vi.fn()
    // make the pushManager.subscribe call reject
    const orig = navigator.serviceWorker
    Object.assign(navigator, {
      serviceWorker: {
        ready: Promise.resolve({
          pushManager: {
            getSubscription: vi.fn().mockResolvedValue(null),
            subscribe: vi.fn().mockRejectedValue(new Error('quota')),
          },
        }),
      },
    })
    render(<PushNotificationsSection showToast={showToast} />)
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-checked', 'false'))
    fireEvent.click(toggle())
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('settings.push_error'))
    expect(toggle()).toHaveAttribute('aria-checked', 'false')
    Object.assign(navigator, { serviceWorker: orig })
  })

  it('unsubscribes locally and server-side on disable', async () => {
    installPush({ existing: subscription })
    pushUnsubscribe.mockResolvedValue({ data: {} })
    render(<PushNotificationsSection showToast={vi.fn()} />)
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-checked', 'true'))
    fireEvent.click(toggle())
    await waitFor(() => expect(subscription.unsubscribe).toHaveBeenCalled())
    await waitFor(() =>
      expect(pushUnsubscribe).toHaveBeenCalledWith('https://push.example/abc'),
    )
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-checked', 'false'))
  })

  it('keeps the local unsubscribe even when the server cleanup fails', async () => {
    installPush({ existing: subscription })
    pushUnsubscribe.mockRejectedValue(new Error('gone'))
    const showToast = vi.fn()
    render(<PushNotificationsSection showToast={showToast} />)
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-checked', 'true'))
    fireEvent.click(toggle())
    await waitFor(() => expect(subscription.unsubscribe).toHaveBeenCalled())
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-checked', 'false'))
    expect(showToast).not.toHaveBeenCalledWith('settings.push_error')
  })
})
