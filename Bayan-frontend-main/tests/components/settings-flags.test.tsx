import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}))

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({ t: (k: string) => k, direction: 'rtl', language: 'ar', changeLanguage: vi.fn(), isReady: true }),
}))

// FP-8 task 2: the settings rows read their flags through isFeatureEnabled()
// (the single parse path in lib/feature-flags.ts) instead of inlining a
// process.env check. The default-ON policy is asserted in feature-flags.test.ts.
vi.mock('@/lib/feature-flags', () => ({
  isFeatureEnabled: vi.fn(),
  FEATURE_FLAGS: {},
}))

vi.mock('@/components/profile/settings/profile-form-modal', () => ({ ProfileFormModal: () => null }))
vi.mock('@/components/profile/settings/fav-categories-modal', () => ({ FavCategoriesModal: () => null }))
vi.mock('@/components/profile/settings/email-password-modal', () => ({ EmailPasswordModal: () => null }))
vi.mock('@/components/profile/settings/two-factor-modal', () => ({ TwoFactorModal: () => null }))
vi.mock('@/components/profile/settings/notification-prefs', () => ({ NotificationPrefsSection: () => null }))
vi.mock('@/components/profile/settings/data-permissions-modal', () => ({ DataPermissionsModal: () => null }))
vi.mock('@/components/profile/settings/reading-history-modal', () => ({ ReadingHistoryModal: () => null }))
vi.mock('@/components/profile/settings/account-danger-zone', () => ({ AccountDangerZone: () => null }))
vi.mock('@/components/profile/settings/language-section', () => ({ LanguageSection: () => null }))
vi.mock('@/components/profile/settings/theme-section', () => ({ ThemeSection: () => null }))
vi.mock('@/components/profile/settings/accessibility-section', () => ({ AccessibilitySection: () => null }))
vi.mock('@/components/profile/settings/legal-modals', () => ({ LegalModals: () => null }))

import { SettingsScreen } from '@/components/profile/settings-screen'
import { isFeatureEnabled } from '@/lib/feature-flags'

describe('SettingsScreen flag-gated rows (T3.1)', () => {
  beforeEach(() => {
    vi.mocked(isFeatureEnabled).mockReset()
    vi.mocked(isFeatureEnabled).mockReturnValue(true)
  })

  it('hides flag-gated rows when their flags are off', () => {
    vi.mocked(isFeatureEnabled).mockReturnValue(false)
    render(<SettingsScreen />)
    expect(screen.queryByText('settings.fav_categories')).toBeNull()
    expect(screen.queryByText('settings.data_permissions')).toBeNull()
    expect(screen.queryByText('settings.reading_history')).toBeNull()
    // Non-gated rows stay visible.
    expect(screen.getByText('settings.name_avatar')).toBeTruthy()
    expect(screen.getByText('settings.export_data')).toBeTruthy()
  })

  it('shows flag-gated rows when their flags are on', () => {
    render(<SettingsScreen />)
    expect(screen.getByText('settings.fav_categories')).toBeTruthy()
    expect(screen.getByText('settings.data_permissions')).toBeTruthy()
    expect(screen.getByText('settings.reading_history')).toBeTruthy()
  })

  it('asks the shared flag resolver for exactly the three settings flags', () => {
    render(<SettingsScreen />)
    expect(vi.mocked(isFeatureEnabled)).toHaveBeenCalledWith('FAV_CATEGORIES')
    expect(vi.mocked(isFeatureEnabled)).toHaveBeenCalledWith('PRIVACY_SETTINGS')
    expect(vi.mocked(isFeatureEnabled)).toHaveBeenCalledWith('READING_HISTORY')
  })
})