import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

// A module-level `t` mirrors the real `useCallback`-memoized translator. An
// inline arrow here would be a new identity every render and would re-trigger
// the screens' `t`-keyed fetch effects on every state change.
const t = (k: string, params?: Record<string, unknown>) =>
  params ? `${k}:${JSON.stringify(params)}` : k

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t,
    direction: 'rtl',
    language: 'en',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

const listKeys = vi.fn()
const createKey = vi.fn()
const revokeKey = vi.fn()
vi.mock('@/lib/api/api-keys', () => ({
  apiKeysApi: {
    list: (...a: unknown[]) => listKeys(...a),
    create: (...a: unknown[]) => createKey(...a),
    revoke: (...a: unknown[]) => revokeKey(...a),
  },
}))

const getLoginHistory = vi.fn()
const getPreferences = vi.fn()
const updatePreferences = vi.fn()
vi.mock('@/lib/api/account', () => ({
  accountApi: {
    getLoginHistory: (...a: unknown[]) => getLoginHistory(...a),
    getPreferences: (...a: unknown[]) => getPreferences(...a),
    updatePreferences: (...a: unknown[]) => updatePreferences(...a),
  },
}))

import { ApiKeysScreen } from '@/components/profile/api-keys-screen'
import { LoginHistoryScreen } from '@/components/profile/login-history-screen'
import { PreferencesScreen } from '@/components/profile/preferences-screen'
import type { ApiKey } from '@/lib/api/api-keys'

const key = (over: Partial<ApiKey> = {}): ApiKey => ({
  id: 'k1',
  name: 'Laptop CI',
  key_prefix: 'bk_live_abcd',
  scopes: ['books:read'],
  is_active: true,
  created_at: '2026-03-04T10:00:00Z',
  last_used_at: null,
  ...over,
})

beforeEach(() => {
  vi.clearAllMocks()
  listKeys.mockResolvedValue([])
  getLoginHistory.mockResolvedValue({ data: { entries: [] } })
  getPreferences.mockResolvedValue({ data: { prefs: {} } })
  Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
})

/* ------------------------------------------------------------- API keys */

describe('ApiKeysScreen', () => {
  it('shows a spinner while the key list loads', () => {
    listKeys.mockReturnValue(new Promise(() => {}))
    const { container } = render(<ApiKeysScreen />)
    expect(container.querySelector('.animate-spin')).toBeTruthy()
  })

  it('shows the empty state when the user has no keys', async () => {
    render(<ApiKeysScreen />)
    await waitFor(() => expect(screen.getByText('profile.no_keys')).toBeTruthy())
    expect(screen.getByText('profile.no_keys_desc')).toBeTruthy()
  })

  it('surfaces a load error', async () => {
    listKeys.mockRejectedValue(new Error('nope'))
    render(<ApiKeysScreen />)
    await waitFor(() => expect(screen.getByText('profile.api_keys_load_error')).toBeTruthy())
  })

  it('lists keys with name, prefix and active state', async () => {
    listKeys.mockResolvedValue([key()])
    render(<ApiKeysScreen />)
    await waitFor(() => expect(screen.getByText('Laptop CI')).toBeTruthy())
    expect(screen.getByText('bk_live_abcd')).toBeTruthy()
    expect(screen.getByText(/profile\.key_active/)).toBeTruthy()
  })

  it('labels a revoked key as revoked', async () => {
    listKeys.mockResolvedValue([key({ is_active: false })])
    render(<ApiKeysScreen />)
    await waitFor(() => expect(screen.getByText(/profile\.key_revoked/)).toBeTruthy())
  })

  it('opens the create form and creates a key', async () => {
    createKey.mockResolvedValue({
      key_id: 'k2',
      plaintext_key: 'bk_live_SECRET',
      key_prefix: 'bk_live_SECR',
      name: 'Phone',
      scopes: ['books:read'],
    })
    listKeys.mockResolvedValueOnce([]).mockResolvedValue([key({ id: 'k2', name: 'Phone' })])
    render(<ApiKeysScreen />)
    await waitFor(() => screen.getByText('profile.no_keys'))
    fireEvent.click(screen.getByRole('button', { name: /profile\.new_key/ }))
    fireEvent.change(screen.getByPlaceholderText('profile.key_name_placeholder'), {
      target: { value: '  Phone  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: /profile\.create_key/ }))
    await waitFor(() => expect(createKey).toHaveBeenCalledWith('Phone'))
  })

  it('keeps the create button disabled for a blank name', async () => {
    render(<ApiKeysScreen />)
    await waitFor(() => screen.getByText('profile.no_keys'))
    fireEvent.click(screen.getByRole('button', { name: /profile\.new_key/ }))
    expect(screen.getByRole('button', { name: /profile\.create_key/ })).toBeDisabled()
  })

  it('reveals the new key and lets the user re-hide / re-show it', async () => {
    createKey.mockResolvedValue({
      key_id: 'k2',
      plaintext_key: 'bk_live_SECRET',
      key_prefix: 'bk_live_SECR',
      name: 'Phone',
      scopes: [],
    })
    render(<ApiKeysScreen />)
    await waitFor(() => screen.getByText('profile.no_keys'))
    fireEvent.click(screen.getByRole('button', { name: /profile\.new_key/ }))
    fireEvent.change(screen.getByPlaceholderText('profile.key_name_placeholder'), {
      target: { value: 'Phone' },
    })
    fireEvent.click(screen.getByRole('button', { name: /profile\.create_key/ }))
    await waitFor(() => expect(screen.getByText('bk_live_SECRET')).toBeTruthy())
    // shown once at creation, but re-hideable
    fireEvent.click(screen.getByRole('button', { name: 'aria.hide_key' }))
    const code = screen.getByText('bk_live_SECRET')
    expect(code.className).toContain('blur-sm')
    expect(code.className).toContain('select-none')
    fireEvent.click(screen.getByRole('button', { name: 'aria.show_key' }))
    expect(screen.getByText('bk_live_SECRET').className).not.toContain('blur-sm')
  })

  it('copies the plaintext key to the clipboard', async () => {
    createKey.mockResolvedValue({
      key_id: 'k2',
      plaintext_key: 'bk_live_SECRET',
      key_prefix: 'bk_live_SECR',
      name: 'Phone',
      scopes: [],
    })
    render(<ApiKeysScreen />)
    await waitFor(() => screen.getByText('profile.no_keys'))
    fireEvent.click(screen.getByRole('button', { name: /profile\.new_key/ }))
    fireEvent.change(screen.getByPlaceholderText('profile.key_name_placeholder'), {
      target: { value: 'Phone' },
    })
    fireEvent.click(screen.getByRole('button', { name: /profile\.create_key/ }))
    await waitFor(() => screen.getByText('bk_live_SECRET'))
    fireEvent.click(screen.getByRole('button', { name: 'aria.copy_key' }))
    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('bk_live_SECRET'),
    )
  })

  it('requires a second click to confirm a revoke (2-step destructive confirm)', async () => {
    listKeys.mockResolvedValue([key()])
    revokeKey.mockResolvedValue(undefined)
    render(<ApiKeysScreen />)
    await waitFor(() => screen.getByText('Laptop CI'))
    const first = screen.getByRole('button', { name: 'profile.revoke_key' })
    fireEvent.click(first)
    expect(revokeKey).not.toHaveBeenCalled()
    // the affordance re-labels itself as the confirmation
    const confirm = screen.getByRole('button', { name: 'profile.confirm_revoke' })
    expect(confirm.className).toContain('animate-pulse')
    fireEvent.click(confirm)
    await waitFor(() => expect(revokeKey).toHaveBeenCalledWith('k1'))
  })

  it('removes the revoked key from the list', async () => {
    listKeys.mockResolvedValue([key()])
    revokeKey.mockResolvedValue(undefined)
    render(<ApiKeysScreen />)
    await waitFor(() => screen.getByText('Laptop CI'))
    fireEvent.click(screen.getByRole('button', { name: 'profile.revoke_key' }))
    fireEvent.click(screen.getByRole('button', { name: 'profile.confirm_revoke' }))
    await waitFor(() => expect(screen.getByText('profile.no_keys')).toBeTruthy())
  })

  it('surfaces a revoke failure and keeps the key listed', async () => {
    listKeys.mockResolvedValue([key()])
    revokeKey.mockRejectedValue(new Error('boom'))
    render(<ApiKeysScreen />)
    await waitFor(() => screen.getByText('Laptop CI'))
    fireEvent.click(screen.getByRole('button', { name: 'profile.revoke_key' }))
    fireEvent.click(screen.getByRole('button', { name: 'profile.confirm_revoke' }))
    await waitFor(() =>
      expect(screen.getByText('profile.api_keys_revoke_error')).toBeTruthy(),
    )
    expect(screen.getByText('Laptop CI')).toBeTruthy()
  })

  it('surfaces a create failure', async () => {
    createKey.mockRejectedValue(new Error('boom'))
    render(<ApiKeysScreen />)
    await waitFor(() => screen.getByText('profile.no_keys'))
    fireEvent.click(screen.getByRole('button', { name: /profile\.new_key/ }))
    fireEvent.change(screen.getByPlaceholderText('profile.key_name_placeholder'), {
      target: { value: 'Phone' },
    })
    fireEvent.click(screen.getByRole('button', { name: /profile\.create_key/ }))
    await waitFor(() => expect(screen.getByText('profile.api_keys_create_error')).toBeTruthy())
  })

  it('creates on Enter inside the name field', async () => {
    createKey.mockResolvedValue({
      key_id: 'k2',
      plaintext_key: 'bk_live_SECRET',
      key_prefix: 'p',
      name: 'Phone',
      scopes: [],
    })
    render(<ApiKeysScreen />)
    await waitFor(() => screen.getByText('profile.no_keys'))
    fireEvent.click(screen.getByRole('button', { name: /profile\.new_key/ }))
    fireEvent.change(screen.getByPlaceholderText('profile.key_name_placeholder'), {
      target: { value: 'Phone' },
    })
    fireEvent.keyDown(screen.getByPlaceholderText('profile.key_name_placeholder'), {
      key: 'Enter',
    })
    await waitFor(() => expect(createKey).toHaveBeenCalledWith('Phone'))
  })

  it('renders a back control only when onBack is supplied', async () => {
    const onBack = vi.fn()
    const { rerender } = render(<ApiKeysScreen />)
    expect(screen.queryByRole('button', { name: 'common.back' })).toBeNull()
    rerender(<ApiKeysScreen onBack={onBack} />)
    fireEvent.click(screen.getByRole('button', { name: 'common.back' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})

/* --------------------------------------------------------- login history */

describe('LoginHistoryScreen', () => {
  const entry = (over = {}) => ({
    id: 'e1',
    provider: 'password',
    ip_address: '10.0.0.5',
    success: true,
    attempted_at: '2026-03-04T10:00:00Z',
    failure_reason: null,
    ...over,
  })

  it('renders skeleton rows while loading', () => {
    getLoginHistory.mockReturnValue(new Promise(() => {}))
    const { container } = render(<LoginHistoryScreen onBack={vi.fn()} />)
    expect(container.querySelectorAll('.animate-pulse').length).toBe(5)
  })

  it('renders the empty state', async () => {
    render(<LoginHistoryScreen onBack={vi.fn()} />)
    await waitFor(() =>
      expect(screen.getByText('settings.no_login_history')).toBeTruthy(),
    )
  })

  it('renders entries with success/failure labelling', async () => {
    getLoginHistory.mockResolvedValue({
      data: { entries: [entry(), entry({ id: 'e2', success: false, failure_reason: 'bad password' })] },
    })
    render(<LoginHistoryScreen onBack={vi.fn()} />)
    await waitFor(() => expect(screen.getByText('settings.login_success')).toBeTruthy())
    expect(screen.getByText('settings.login_failed')).toBeTruthy()
    expect(screen.getByText(/bad password/)).toBeTruthy()
  })

  it('renders a provider + IP line', async () => {
    getLoginHistory.mockResolvedValue({ data: { entries: [entry()] } })
    render(<LoginHistoryScreen onBack={vi.fn()} />)
    await waitFor(() => expect(screen.getByText(/10\.0\.0\.5/)).toBeTruthy())
  })

  it('surfaces a load error', async () => {
    getLoginHistory.mockRejectedValue(new Error('HISTORY_DOWN'))
    render(<LoginHistoryScreen onBack={vi.fn()} />)
    await waitFor(() => expect(screen.getByText('HISTORY_DOWN')).toBeTruthy())
  })

  it('skips the fetch entirely when entries are injected (sessions inline path)', async () => {
    render(<LoginHistoryScreen onBack={vi.fn()} entries={[entry()] as never} />)
    expect(getLoginHistory).not.toHaveBeenCalled()
    expect(screen.getByText('settings.login_success')).toBeTruthy()
  })

  it('navigates back', () => {
    const onBack = vi.fn()
    render(<LoginHistoryScreen onBack={onBack} />)
    fireEvent.click(screen.getByRole('button', { name: 'common.back' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})

/* ----------------------------------------------------------- preferences */

describe('PreferencesScreen', () => {
  it('renders 7 toggle rows', async () => {
    render(<PreferencesScreen onBack={vi.fn()} />)
    await waitFor(() => expect(screen.getAllByRole('button').length).toBeGreaterThan(7))
    const labels = [
      'settings.reading_history',
      'settings.allow_usage_data',
      'settings.personalized_ads',
      'settings.save_reading_history',
      'settings.use_for_recommendations',
      'settings.show_activity',
    ]
    for (const l of labels) expect(screen.getByText(l)).toBeTruthy()
  })

  it('reflects the loaded preference values', async () => {
    getPreferences.mockResolvedValue({ data: { prefs: { reading_history: true } } })
    render(<PreferencesScreen onBack={vi.fn()} />)
    await waitFor(() => expect(screen.getByText('settings.reading_history')).toBeTruthy())
    // the reading_history row shows the checked affordance (a Check icon)
    const row = screen.getByText('settings.reading_history').closest('button')!
    expect(row.querySelector('svg')).toBeTruthy()
  })

  it('saves the full preference map on Save', async () => {
    updatePreferences.mockResolvedValue({ data: {} })
    getPreferences.mockResolvedValue({ data: { prefs: { reading_history: true } } })
    render(<PreferencesScreen onBack={vi.fn()} />)
    await waitFor(() => screen.getByText('settings.reading_history'))
    fireEvent.click(screen.getByText('settings.personalized_ads').closest('button')!)
    fireEvent.click(screen.getByRole('button', { name: /settings\.save_settings/ }))
    await waitFor(() =>
      expect(updatePreferences).toHaveBeenCalledWith({
        prefs: { reading_history: true, personalized_ads: true },
      }),
    )
  })

  it('shows the saved confirmation after a successful save', async () => {
    updatePreferences.mockResolvedValue({ data: {} })
    render(<PreferencesScreen onBack={vi.fn()} />)
    await waitFor(() => screen.getByText('settings.reading_history'))
    fireEvent.click(screen.getByRole('button', { name: /settings\.save_settings/ }))
    await waitFor(() => expect(screen.getByRole('button', { name: /settings\.save$/ })).toBeTruthy())
  })

  it('surfaces a save failure', async () => {
    updatePreferences.mockRejectedValue(new Error('PREFS_SAVE_FAILED'))
    render(<PreferencesScreen onBack={vi.fn()} />)
    await waitFor(() => screen.getByText('settings.reading_history'))
    fireEvent.click(screen.getByRole('button', { name: /settings\.save_settings/ }))
    await waitFor(() => expect(screen.getByText('PREFS_SAVE_FAILED')).toBeTruthy())
  })

  it('surfaces a load failure', async () => {
    getPreferences.mockRejectedValue(new Error('PREFS_LOAD_FAILED'))
    render(<PreferencesScreen onBack={vi.fn()} />)
    await waitFor(() => expect(screen.getByText('PREFS_LOAD_FAILED')).toBeTruthy())
  })

  it('resets the saved flag when a toggle is flipped again', async () => {
    updatePreferences.mockResolvedValue({ data: {} })
    render(<PreferencesScreen onBack={vi.fn()} />)
    await waitFor(() => screen.getByText('settings.reading_history'))
    const save = () => screen.getByRole('button', { name: /settings\.save_settings/ })
    fireEvent.click(save())
    await waitFor(() => screen.getByRole('button', { name: /settings\.save$/ }))
    fireEvent.click(screen.getByText('settings.personalized_ads').closest('button')!)
    expect(save()).toBeTruthy()
  })

  it('navigates back', () => {
    const onBack = vi.fn()
    render(<PreferencesScreen onBack={onBack} />)
    fireEvent.click(screen.getByRole('button', { name: 'common.back' }))
    expect(onBack).toHaveBeenCalledTimes(1)
  })
})
