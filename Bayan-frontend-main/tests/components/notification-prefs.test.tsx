import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('@/components/ui/toggle', () => ({
  Toggle: ({ label, checked, onChange }: any) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange?.(!checked)}
    />
  ),
}))

vi.mock('@/lib/api/notifications', () => ({
  notificationsApi: {
    getPreferences: vi.fn(),
    updatePreference: vi.fn(),
  },
}))

import { NotificationPrefsSection } from '@/components/profile/settings/notification-prefs'
import { notificationsApi } from '@/lib/api/notifications'

const switchByName = (name: string) =>
  screen.getByRole('switch', { name }) as HTMLButtonElement

describe('NotificationPrefsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(notificationsApi.getPreferences).mockResolvedValue([])
    vi.mocked(notificationsApi.updatePreference).mockResolvedValue(undefined)
  })

  it('loads saved values using the backend snake_case preference ids', async () => {
    vi.mocked(notificationsApi.getPreferences).mockResolvedValue([
      { id: 'book_available', enabled: false },
      { id: 'order_updates', enabled: false },
      { id: 'reading_reminders', enabled: true },
      { id: 'offers', enabled: false },
    ] as any)

    render(<NotificationPrefsSection />)

    await waitFor(() => {
      expect(switchByName('settings.new_books').getAttribute('aria-checked')).toBe('false')
    })
    expect(switchByName('settings.order_updates').getAttribute('aria-checked')).toBe('false')
    expect(switchByName('settings.reading_reminder').getAttribute('aria-checked')).toBe('true')
    expect(switchByName('settings.offers').getAttribute('aria-checked')).toBe('false')
  })

  it('falls back to defaults while loading and on empty response', async () => {
    render(<NotificationPrefsSection />)
    await waitFor(() => {
      expect(notificationsApi.getPreferences).toHaveBeenCalled()
    })
    expect(switchByName('settings.new_books').getAttribute('aria-checked')).toBe('true')
    expect(switchByName('settings.reading_reminder').getAttribute('aria-checked')).toBe('false')
  })

  it('persists a change with the matching backend key', async () => {
    render(<NotificationPrefsSection />)
    await waitFor(() => {
      expect(notificationsApi.getPreferences).toHaveBeenCalled()
    })

    fireEvent.click(switchByName('settings.new_books'))

    await waitFor(() => {
      expect(notificationsApi.updatePreference).toHaveBeenCalledWith('book_available', false)
    })
  })

  it('rolls the toggle back when persisting fails', async () => {
    vi.mocked(notificationsApi.updatePreference).mockRejectedValue(new Error('offline'))
    render(<NotificationPrefsSection />)
    await waitFor(() => {
      expect(notificationsApi.getPreferences).toHaveBeenCalled()
    })
    const toggle = switchByName('settings.offers')
    expect(toggle.getAttribute('aria-checked')).toBe('true')

    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-checked')).toBe('false')

    await waitFor(() => {
      expect(toggle.getAttribute('aria-checked')).toBe('true')
    })
    expect(notificationsApi.updatePreference).toHaveBeenCalledWith('offers', false)
  })
})
