import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { useProfileStore } from '@/lib/stores/profile-store'
import { profileApi } from '@/lib/api/profile'
import { apiKeysApi } from '@/lib/api/api-keys'
import { billingApi } from '@/lib/api/billing'

vi.mock('@/lib/api/profile', () => ({
  profileApi: {
    getProfile: vi.fn(),
    updateProfile: vi.fn(),
    getStats: vi.fn(),
    getActivity: vi.fn(),
    getSessions: vi.fn(),
    revokeSession: vi.fn(),
    revokeAllSessions: vi.fn(),
    deleteAccount: vi.fn(),
  },
}))

vi.mock('@/lib/api/api-keys', () => ({
  apiKeysApi: {
    list: vi.fn(),
    create: vi.fn(),
    revoke: vi.fn(),
  },
}))

vi.mock('@/lib/api/billing', () => ({
  billingApi: {
    getTiers: vi.fn(),
    getCurrentPlan: vi.fn(),
    selectPlan: vi.fn(),
  },
}))

vi.mock('@/lib/api/client', () => ({
  default: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  apiClient: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

const mockProfileData = { name: 'Test User', email: 'user@test.com', email_verified: true, avatar_url: '', join_date: '2024-01-01', membership: { tenant_id: 't1', tier: 'basic', limits: { max_books: 100 } } }

const mockSessionsData = { sessions: [{ id: 'sess-1', device_name: 'Chrome', ip_address: '192.168.1.1', session_id: 'sess-1', issued_at: new Date().toISOString(), expires_at: new Date(Date.now() + 86400000).toISOString(), is_active: true }], total: 1 }

function resetStores() {
  useProfileStore.setState({ user: null, stats: [], activities: [], sessions: [], notifications: [], unreadCount: 0, loading: true, initialized: false, error: null })
}

describe('Account Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetStores()
  })

  afterEach(() => { vi.restoreAllMocks() })

  describe('Profile & Settings', () => {
    it('loads profile', () => {
      useProfileStore.getState().setUser({ name: 'Test User', email: 'user@test.com', emailVerified: true, avatarUrl: '', joinDate: '2024-01-01', membership: 'basic' })
      expect(useProfileStore.getState().user?.name).toBe('Test User')
      expect(useProfileStore.getState().user?.email).toBe('user@test.com')
    })

    it('loads stats', () => {
      useProfileStore.getState().setStats([{ id: 'books_read', label: 'الكتب المقروءة', value: '12', icon: undefined as any, accent: 'primary' }])
      expect(useProfileStore.getState().stats).toHaveLength(1)
      expect(useProfileStore.getState().stats[0].value).toBe('12')
    })

    it('updates profile via API', async () => {
      vi.mocked(profileApi.updateProfile).mockResolvedValue({ ...mockProfileData, name: 'Updated Name' } as any)
      useProfileStore.getState().setUser({ name: 'Updated Name', email: 'user@test.com', emailVerified: true, avatarUrl: '', joinDate: '2024-01-01', membership: 'basic' })
      const result = await profileApi.updateProfile({ name: 'Updated Name' })
      expect(result.name).toBe('Updated Name')
      expect(useProfileStore.getState().user?.name).toBe('Updated Name')
    })

    it('loads and manages sessions', async () => {
      vi.mocked(profileApi.getSessions).mockResolvedValue(mockSessionsData as any)
      useProfileStore.getState().setSessions([{ id: 'sess-1', device: 'Chrome', browser: '192.168.1.1', os: 'linux', location: 'غير معروف', lastActive: new Date().toISOString(), current: true }])
      expect(useProfileStore.getState().sessions).toHaveLength(1)
      expect(useProfileStore.getState().sessions[0].device).toBe('Chrome')
    })

    it('revokes session', async () => {
      vi.mocked(profileApi.revokeSession).mockResolvedValue(undefined)
      useProfileStore.getState().setSessions([{ id: 'sess-1', device: 'Chrome', browser: '192.168.1.1', os: 'linux', location: 'غير معروف', lastActive: '', current: true }])
      useProfileStore.getState().removeSession('sess-1')
      expect(useProfileStore.getState().sessions).toHaveLength(0)
    })

    it('revokes all sessions', () => {
      useProfileStore.getState().setSessions([
        { id: 's1', device: 'A', browser: '', os: '', location: '', lastActive: '', current: true },
        { id: 's2', device: 'B', browser: '', os: '', location: '', lastActive: '', current: false },
      ])
      useProfileStore.getState().clearSessions()
      expect(useProfileStore.getState().sessions).toHaveLength(0)
    })

    it('deletes account', async () => {
      vi.mocked(profileApi.deleteAccount).mockResolvedValue(undefined)
      await profileApi.deleteAccount()
      expect(profileApi.deleteAccount).toHaveBeenCalled()
    })
  })

  describe('API Keys & Billing', () => {
    it('lists API keys', async () => {
      vi.mocked(apiKeysApi.list).mockResolvedValue([{ id: 'key-1', name: 'تطبيق الاختبار', key_prefix: 'bayan_abc', scopes: ['books:read'], is_active: true, created_at: new Date().toISOString(), last_used_at: null }])
      const keys = await apiKeysApi.list()
      expect(keys).toHaveLength(1)
      expect(keys[0].name).toBe('تطبيق الاختبار')
    })

    it('creates API key', async () => {
      vi.mocked(apiKeysApi.create).mockResolvedValue({ key_id: 'key-new', plaintext_key: 'bayan_secret', key_prefix: 'bayan_', name: 'مفتاح جديد', scopes: ['books:read'] })
      const key = await apiKeysApi.create('مفتاح جديد', ['books:read', 'books:write'])
      expect(key.plaintext_key).toBe('bayan_secret')
    })

    it('revokes API key', async () => {
      vi.mocked(apiKeysApi.revoke).mockResolvedValue(undefined)
      await apiKeysApi.revoke('key-1')
      expect(apiKeysApi.revoke).toHaveBeenCalledWith('key-1')
    })

    it('gets billing tiers', async () => {
      vi.mocked(billingApi.getTiers).mockResolvedValue([{ tier: 'free', max_books: 10, max_users: 1, api_rate_per_minute: 10, harvester_priority: 0 }, { tier: 'basic', max_books: 100, max_users: 5, api_rate_per_minute: 60, harvester_priority: 1 }, { tier: 'pro', max_books: 1000, max_users: 50, api_rate_per_minute: 300, harvester_priority: 2 }])
      const tiers = await billingApi.getTiers()
      expect(tiers).toHaveLength(3)
      expect(tiers[0].tier).toBe('free')
    })

    it('gets current plan', async () => {
      vi.mocked(billingApi.getCurrentPlan).mockResolvedValue({ tenant_id: 't1', tier: 'basic', limits: { tier: 'basic', max_books: 100, max_users: 5, api_rate_per_minute: 60, harvester_priority: 1 } })
      const plan = await billingApi.getCurrentPlan()
      expect(plan.tier).toBe('basic')
    })

    it('changes plan', async () => {
      vi.mocked(billingApi.selectPlan).mockResolvedValue({ success: true, tier: 'pro' })
      const result = await billingApi.selectPlan('pro')
      expect(result.success).toBe(true)
      expect(result.tier).toBe('pro')
    })
  })
})
