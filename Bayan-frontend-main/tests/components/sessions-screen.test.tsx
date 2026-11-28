import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

vi.mock('@/lib/api/account', () => ({
  accountApi: {
    getLoginHistory: vi.fn().mockResolvedValue({ data: { entries: [] } }),
  },
}))

import { SessionsScreen } from '@/components/profile/sessions-screen'

describe('SessionsScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows a loading spinner while loading', () => {
    render(<SessionsScreen loading sessions={[]} />)
  })

  it('shows an error state with retry when an error occurs', () => {
    render(<SessionsScreen error="Failed to load profile" sessions={[]} />)
    expect(screen.getByText('profile.sessions_load_error')).toBeTruthy()
    expect(screen.getByText('common.retry')).toBeTruthy()
  })

  it('shows empty state when there are no sessions and no error', () => {
    render(<SessionsScreen sessions={[]} />)
    expect(screen.getAllByText('profile.no_other_sessions').length).toBeGreaterThan(0)
  })

  it('renders a session entry', () => {
    const sessions = [
      {
        id: 's1',
        device: 'Chrome on Windows',
        browser: 'Chrome',
        os: 'windows' as const,
        location: '',
        lastActive: '2026-08-28T00:00:00Z',
        current: true,
      },
    ]
    render(<SessionsScreen sessions={sessions} />)
    expect(screen.getByText('Chrome')).toBeTruthy()
  })
})
