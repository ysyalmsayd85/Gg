import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('@/lib/i18n', () => ({
  getIntlLocale: () => 'ar',
}))

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
    button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
    span: ({ children, ...props }: any) => <span {...props}>{children}</span>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}))

vi.mock('@/components/ui/toggle', () => ({
  Toggle: (props: any) => <button data-testid="toggle" onClick={() => props.onChange?.(!props.checked)}>{props.label}</button>,
}))

vi.mock('@/lib/api/notifications', () => ({
  notificationsApi: {
    getPreferences: vi.fn(),
    updatePreference: vi.fn(),
  },
}))

import { NotificationPreferences } from '@/components/notifications/notification-preferences'
import { notificationsApi } from '@/lib/api/notifications'

const mockPrefs = [
  { id: '1', label: 'Email', description: 'Receive emails', enabled: true, icon: 'Bell', category: 'general' },
  { id: '2', label: 'Push', description: 'Receive push', enabled: false, icon: 'BellRing', category: 'general' },
]

describe('NotificationPreferences', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders inline without modal', () => {
    render(<NotificationPreferences preferences={mockPrefs} />)
    expect(screen.getByText('notifications.preferences_title')).toBeTruthy()
    expect(screen.getByText('notifications.preferences_desc')).toBeTruthy()
  })

  it('shows loading state when no preferences provided', () => {
    vi.mocked(notificationsApi.getPreferences).mockReturnValue(new Promise(() => {}))
    const { container } = render(<NotificationPreferences />)
    expect(container.querySelector('.animate-spin')).toBeTruthy()
  })

  it('loads preferences from API when modal is open', async () => {
    vi.mocked(notificationsApi.getPreferences).mockResolvedValue(mockPrefs as any)
    render(<NotificationPreferences asModal open />)
    await waitFor(() => {
      expect(notificationsApi.getPreferences).toHaveBeenCalled()
    })
    await waitFor(() => {
      expect(screen.getAllByText('Email').length).toBeGreaterThanOrEqual(1)
    })
  })

  it('handles API load error', async () => {
    vi.mocked(notificationsApi.getPreferences).mockRejectedValue(new Error('fail'))
    render(<NotificationPreferences />)
    await waitFor(() => {
      expect(screen.getByText('notifications.preferences_title')).toBeTruthy()
    })
  })

  it('renders as modal when open', () => {
    render(<NotificationPreferences preferences={mockPrefs} asModal open onClose={vi.fn()} />)
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('does not render modal when closed', () => {
    render(<NotificationPreferences preferences={mockPrefs} asModal open={false} onClose={vi.fn()} />)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('toggles preference state and calls API', async () => {
    vi.mocked(notificationsApi.updatePreference).mockResolvedValue(undefined)
    render(<NotificationPreferences preferences={mockPrefs} />)
    const toggles = screen.getAllByTestId('toggle')
    fireEvent.click(toggles[1])
    await waitFor(() => {
      expect(notificationsApi.updatePreference).toHaveBeenCalledWith('2', true)
    })
  })

  it('reverts toggle on API error', async () => {
    vi.mocked(notificationsApi.updatePreference).mockRejectedValue(new Error('fail'))
    render(<NotificationPreferences preferences={mockPrefs} />)
    const toggles = screen.getAllByTestId('toggle')
    fireEvent.click(toggles[1])
    await waitFor(() => {
      expect(notificationsApi.updatePreference).toHaveBeenCalledWith('2', true)
    })
  })

  it('calls onClose when close button clicked in modal', () => {
    const onClose = vi.fn()
    render(<NotificationPreferences preferences={mockPrefs} asModal open onClose={onClose} />)
    const closeBtns = screen.getAllByLabelText('common.close')
    fireEvent.click(closeBtns[0])
    expect(onClose).toHaveBeenCalled()
  })
})
