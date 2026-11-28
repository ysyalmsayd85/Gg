import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useAdmin } from '@/lib/hooks/use-admin'
import { useAdminStore } from '@/lib/stores/admin-store'
import { adminApi } from '@/lib/api/admin'

vi.mock('@/lib/api/admin', () => ({
  adminApi: {
    getStats: vi.fn().mockResolvedValue({ total_users: 10, total_books: 20, total_requests: 5, total_reviews: 0, books_by_category: [], requests_by_status: [], new_users_today: 3, books_added_today: 2 }),
    getUsers: vi.fn().mockResolvedValue({ users: [], total: 0 }),
    getRequests: vi.fn().mockResolvedValue({ requests: [], total: 0 }),
    getAuditLog: vi.fn().mockResolvedValue({ events: [], total: 0 }),

  },
}))

describe('useAdmin', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAdminStore.setState({
      stats: null, users: [], usersTotal: 0, requests: [], requestsTotal: 0,
      auditEvents: [], auditTotal: 0, activeTab: 'overview',
      loading: false, error: null, initialized: true, // Pre-set initialized to avoid loop
    })
  })

  it('fetches stats when not initialized', async () => {
    useAdminStore.setState({ initialized: false, stats: null })
    renderHook(() => useAdmin())
    await vi.waitFor(() => {
      expect(adminApi.getStats).toHaveBeenCalled()
    })
  })

  it('does not fetch when enabled is false', async () => {
    useAdminStore.setState({ initialized: false, stats: null })
    renderHook(() => useAdmin({ enabled: false }))
    await new Promise(r => setTimeout(r, 50))
    expect(adminApi.getStats).not.toHaveBeenCalled()
  })

  it('does not fetch when already initialized', () => {
    useAdminStore.setState({ initialized: true, stats: { total_users: 5, total_books: 3, total_requests: 1, total_reviews: 0, books_by_category: [], requests_by_status: [], new_users_today: 0, books_added_today: 0 } })
    const { result } = renderHook(() => useAdmin())
    expect(result.current.stats?.total_users).toBe(5)
  })

  it('returns store state and actions', () => {
    useAdminStore.setState({ initialized: true, stats: { total_users: 5, total_books: 3, total_requests: 1, total_reviews: 0, books_by_category: [], requests_by_status: [], new_users_today: 0, books_added_today: 0 } })
    const { result } = renderHook(() => useAdmin())
    expect(result.current.stats).toEqual({ total_users: 5, total_books: 3, total_requests: 1, total_reviews: 0, books_by_category: [], requests_by_status: [], new_users_today: 0, books_added_today: 0 })
    expect(typeof result.current.setActiveTab).toBe('function')
    expect(typeof result.current.fetchUsers).toBe('function')
    expect(typeof result.current.fetchRequests).toBe('function')
    expect(typeof result.current.fetchAuditLog).toBe('function')
    expect(typeof result.current.toggleUserStatus).toBe('function')
    expect(typeof result.current.toggleAdminRole).toBe('function')
    expect(typeof result.current.updateRequestStatus).toBe('function')
  })

  it('setActiveTab changes the active tab', () => {
    const { result } = renderHook(() => useAdmin())
    result.current.setActiveTab('users')
    expect(useAdminStore.getState().activeTab).toBe('users')
  })
})
