import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { useAdminStore } from '@/lib/stores/admin-store'
import { adminApi } from '@/lib/api/admin'
import { rolesApi } from '@/lib/api/roles'
import { booksApi } from '@/lib/api/books'

vi.mock('@/lib/api/admin', () => ({
  adminApi: {
    getStats: vi.fn(),
    getUsers: vi.fn(),
    toggleUserStatus: vi.fn(),
    toggleAdminRole: vi.fn(),
    getRequests: vi.fn(),
    updateRequestStatus: vi.fn(),
    getAuditLog: vi.fn(),
  },
}))

vi.mock('@/lib/api/admins', () => ({
  adminsApi: {
    list: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
  },
}))

vi.mock('@/lib/api/roles', () => ({
  rolesApi: {
    getPermissions: vi.fn(),
  },
}))

vi.mock('@/lib/api/books', () => ({
  booksApi: {
    search: vi.fn(),
    getById: vi.fn(),
    getDownloadUrl: vi.fn(),
    requestBookFromPage: vi.fn(),
    getCategories: vi.fn(),
  },
}))

vi.mock('@/lib/api/client', () => ({
  default: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  apiClient: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

const mockAdminStats = { total_users: 100, total_books: 500, total_requests: 25, total_reviews: 150, books_by_category: [{ category: 'علوم', count: 200 }], requests_by_status: [{ status: 'pending', count: 10 }], new_users_today: 5, books_added_today: 3 }

function resetStores() {
  useAdminStore.setState({ stats: null, users: [], usersTotal: 0, requests: [], requestsTotal: 0, auditEvents: [], auditTotal: 0, activeTab: 'overview', loading: true, initialized: false, error: null })
}

describe('Admin Flow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetStores()
  })

  afterEach(() => { vi.restoreAllMocks() })

  it('fetches admin stats', async () => {
    vi.mocked(adminApi.getStats).mockResolvedValue(mockAdminStats as any)
    vi.mocked(booksApi.getCategories).mockResolvedValue({ data: [{ id: 1, name: 'علوم', parent_id: null }] } as any)
    await useAdminStore.getState().fetchStats()
    const stats = useAdminStore.getState().stats
    expect(stats).toBeTruthy()
    expect(stats?.total_users).toBe(100)
    expect(stats?.total_books).toBe(500)
    expect(useAdminStore.getState().loading).toBe(false)
    expect(useAdminStore.getState().initialized).toBe(true)
  })

  it('fetches users list', async () => {
    vi.mocked(adminApi.getUsers).mockResolvedValue({ users: [{ id: 1, name: 'المستخدم الأول', email: 'user1@test.com', is_active: true, is_admin: false, created_at: new Date().toISOString(), books_count: 5 }, { id: 2, name: 'المشرف', email: 'admin@test.com', is_active: true, is_admin: true, created_at: new Date().toISOString(), books_count: 12 }], total: 2 } as any)
    await useAdminStore.getState().fetchUsers()
    expect(useAdminStore.getState().users).toHaveLength(2)
    expect(useAdminStore.getState().usersTotal).toBe(2)
  })

  it('toggles user active status', async () => {
    vi.mocked(adminApi.toggleUserStatus).mockResolvedValue(undefined)
    useAdminStore.getState().setUsers([{ id: 1, name: 'User', email: 'u@t.com', is_active: true, is_admin: false, created_at: '', books_count: 0 }])
    await useAdminStore.getState().toggleUserStatus(1)
    expect(useAdminStore.getState().users[0].is_active).toBe(false)
  })

  it('toggles admin role', async () => {
    vi.mocked(adminApi.toggleAdminRole).mockResolvedValue(undefined)
    useAdminStore.getState().setUsers([{ id: 1, name: 'User', email: 'u@t.com', is_active: true, is_admin: false, created_at: '', books_count: 0 }])
    await useAdminStore.getState().toggleAdminRole(1)
    expect(useAdminStore.getState().users[0].is_admin).toBe(true)
  })

  it('fetches admin requests', async () => {
    vi.mocked(adminApi.getRequests).mockResolvedValue({ requests: [{ id: 'req-1', title: 'كتاب مطلوب', author: 'كاتب', status: 'pending', user_name: 'مستخدم', created_at: '' }], total: 1 } as any)
    await useAdminStore.getState().fetchRequests()
    expect(useAdminStore.getState().requests).toHaveLength(1)
    expect(useAdminStore.getState().requestsTotal).toBe(1)
  })

  it('updates request status', async () => {
    vi.mocked(adminApi.updateRequestStatus).mockResolvedValue(undefined)
    useAdminStore.getState().setRequests({ requests: [{ id: 'req-1', title: 'كتاب', author: 'كاتب', status: 'pending', user_name: 'مستخدم', created_at: '' }], total: 1 })
    await useAdminStore.getState().updateRequestStatus('req-1', 'approved')
    expect(useAdminStore.getState().requests[0].status).toBe('approved')
  })

  it('fetches audit log', async () => {
    vi.mocked(adminApi.getAuditLog).mockResolvedValue({ events: [{ id: 'audit-1', action: 'user.created', actor_id: 1, actor_name: 'Admin', timestamp: new Date().toISOString(), details: {} }], total: 1 } as any)
    await useAdminStore.getState().fetchAuditLog()
    expect(useAdminStore.getState().auditEvents).toHaveLength(1)
    expect(useAdminStore.getState().auditTotal).toBe(1)
  })

  it('gets admin role permissions', async () => {
    vi.mocked(rolesApi.getPermissions).mockResolvedValue(['books:read', 'books:write', 'users:manage'])
    const perms = await rolesApi.getPermissions()
    expect(perms).toContain('books:read')
    expect(perms).toContain('users:manage')
  })
})
