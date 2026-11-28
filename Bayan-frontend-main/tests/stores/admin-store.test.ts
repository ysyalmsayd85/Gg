import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useAdminStore } from '@/lib/stores/admin-store'

vi.mock('@/lib/api/admin', () => ({
  adminApi: {
    getStats: vi.fn(),
    getUsers: vi.fn(),
    getRequests: vi.fn(),
    getAuditLog: vi.fn(),
    toggleUserStatus: vi.fn(),
    toggleAdminRole: vi.fn(),
    updateRequestStatus: vi.fn(),
  },
}))

describe('admin-store', () => {
  beforeEach(() => {
    useAdminStore.setState({
      stats: null,
      users: [],
      usersTotal: 0,
      requests: [],
      requestsTotal: 0,
      auditEvents: [],
      auditTotal: 0,
      activeTab: 'overview',
      loading: true,
      initialized: false,
      error: null,
    })
  })

  it('has correct initial state', () => {
    const state = useAdminStore.getState()
    expect(state.stats).toBeNull()
    expect(state.users).toEqual([])
    expect(state.requests).toEqual([])
    expect(state.auditEvents).toEqual([])
    expect(state.activeTab).toBe('overview')
    expect(state.loading).toBe(true)
    expect(state.initialized).toBe(false)
    expect(state.error).toBeNull()
  })

  it('setStats sets stats', () => {
    useAdminStore.getState().setStats({ total_books: 10, total_users: 5, total_requests: 2, total_reviews: 1, books_by_category: [], requests_by_status: [], new_users_today: 0, books_added_today: 0 })
    expect(useAdminStore.getState().stats?.total_books).toBe(10)
  })

  it('setUsers sets users', () => {
    useAdminStore.getState().setUsers([{ id: 1, name: 'u', email: 'e', is_active: true, is_admin: false, created_at: '', books_count: 0 }])
    expect(useAdminStore.getState().users).toHaveLength(1)
  })

  it('setRequests sets requests', () => {
    useAdminStore.getState().setRequests({ requests: [{ id: 'r1', title: 'T', status: 'pending', user_name: 'U', created_at: '' }], total: 1 })
    expect(useAdminStore.getState().requests).toHaveLength(1)
  })

  it('setLoading and setInitialized and setError work', () => {
    useAdminStore.getState().setLoading(false)
    expect(useAdminStore.getState().loading).toBe(false)
    useAdminStore.getState().setInitialized(true)
    expect(useAdminStore.getState().initialized).toBe(true)
    useAdminStore.getState().setError('err')
    expect(useAdminStore.getState().error).toBe('err')
  })

  it('setActiveTab updates tab', () => {
    useAdminStore.getState().setActiveTab('users')
    expect(useAdminStore.getState().activeTab).toBe('users')
  })

  it('fetchStats loads stats on success', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    const mockStats = { total_books: 100, total_users: 50, total_requests: 10, total_reviews: 5, books_by_category: [], requests_by_status: [], new_users_today: 0, books_added_today: 0 }
    vi.mocked(adminApi.getStats).mockResolvedValue(mockStats)

    await useAdminStore.getState().fetchStats()

    const state = useAdminStore.getState()
    expect(state.stats).toEqual(mockStats)
    expect(state.loading).toBe(false)
    expect(state.initialized).toBe(true)
    expect(state.error).toBeNull()
  })

  it('fetchStats sets error on failure', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.getStats).mockRejectedValue(new Error('API error'))

    await useAdminStore.getState().fetchStats()

    const state = useAdminStore.getState()
    expect(state.error).toBe('API error')
    expect(state.loading).toBe(false)
    expect(state.initialized).toBe(true)
  })

  it('fetchUsers loads users on success', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.getUsers).mockResolvedValue({ users: [{ id: 1, name: 'user1', email: 'a@b.com', is_active: true, is_admin: false, created_at: '', books_count: 0 }], total: 1 })

    await useAdminStore.getState().fetchUsers()

    const state = useAdminStore.getState()
    expect(state.users).toHaveLength(1)
    expect(state.usersTotal).toBe(1)
    expect(state.loading).toBe(false)
  })

  it('fetchRequests loads requests on success', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.getRequests).mockResolvedValue({ requests: [{ id: 'req1', title: 'Test', status: 'pending', user_name: 'U', created_at: '' }], total: 1 })

    await useAdminStore.getState().fetchRequests()

    const state = useAdminStore.getState()
    expect(state.requests).toHaveLength(1)
    expect(state.requestsTotal).toBe(1)
  })

  it('fetchAuditLog loads audit events on success', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.getAuditLog).mockResolvedValue({ events: [{ id: 'e1', action: 'login', actor_id: null, timestamp: '' }], total: 1 })

    await useAdminStore.getState().fetchAuditLog()

    const state = useAdminStore.getState()
    expect(state.auditEvents).toHaveLength(1)
    expect(state.auditTotal).toBe(1)
  })

  it('toggleUserStatus toggles is_active', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.toggleUserStatus).mockResolvedValue(undefined)
    useAdminStore.setState({ users: [{ id: 1, name: 'u', email: 'e@e.com', is_active: true, is_admin: false, created_at: '', books_count: 0 }] })

    await useAdminStore.getState().toggleUserStatus(1)

    expect(useAdminStore.getState().users[0].is_active).toBe(false)
  })

  it('toggleUserStatus sets error on failure', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.toggleUserStatus).mockRejectedValue(new Error('Toggle failed'))

    await useAdminStore.getState().toggleUserStatus(1)

    expect(useAdminStore.getState().error).toBe('Toggle failed')
  })

  it('toggleAdminRole toggles is_admin', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.toggleAdminRole).mockResolvedValue(undefined)
    useAdminStore.setState({ users: [{ id: 1, name: 'u', email: 'e@e.com', is_active: true, is_admin: false, created_at: '', books_count: 0 }] })

    await useAdminStore.getState().toggleAdminRole(1)

    expect(useAdminStore.getState().users[0].is_admin).toBe(true)
  })

  it('updateRequestStatus updates request status', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.updateRequestStatus).mockResolvedValue(undefined)
    useAdminStore.setState({ requests: [{ id: 'req1', title: 'Test', status: 'pending', user_name: 'U', created_at: '' }] })

    await useAdminStore.getState().updateRequestStatus('req1', 'approved')

    expect(useAdminStore.getState().requests[0].status).toBe('approved')
  })

  it('fetchUsers sets error on failure', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.getUsers).mockRejectedValue(new Error('Users error'))

    await useAdminStore.getState().fetchUsers()

    expect(useAdminStore.getState().error).toBe('Users error')
    expect(useAdminStore.getState().loading).toBe(false)
  })

  it('fetchRequests sets error on failure', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.getRequests).mockRejectedValue(new Error('Requests error'))

    await useAdminStore.getState().fetchRequests()

    expect(useAdminStore.getState().error).toBe('Requests error')
    expect(useAdminStore.getState().loading).toBe(false)
  })

  it('fetchAuditLog sets error on failure', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.getAuditLog).mockRejectedValue(new Error('Audit error'))

    await useAdminStore.getState().fetchAuditLog()

    expect(useAdminStore.getState().error).toBe('Audit error')
    expect(useAdminStore.getState().loading).toBe(false)
  })

  it('toggleAdminRole sets error on failure', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.toggleAdminRole).mockRejectedValue(new Error('Role error'))

    await useAdminStore.getState().toggleAdminRole(1)

    expect(useAdminStore.getState().error).toBe('Role error')
  })

  it('updateRequestStatus sets error on failure', async () => {
    const { adminApi } = await import('@/lib/api/admin')
    vi.mocked(adminApi.updateRequestStatus).mockRejectedValue(new Error('Update error'))

    await useAdminStore.getState().updateRequestStatus('r1', 'approved')

    expect(useAdminStore.getState().error).toBe('Update error')
  })
})
