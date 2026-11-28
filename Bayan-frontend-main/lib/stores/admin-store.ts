'use client'

import { create } from 'zustand'
import type { AdminStats, AdminUser, AdminRequestsResponse, AuditEvent } from '@/lib/api/admin'
import { adminApi } from '@/lib/api/admin'
import { ApiError, ErrorCode } from '@/lib/types/api'

export type AdminTab = 'overview' | 'users' | 'requests' | 'audit' | 'admins' | 'roles' | 'bulk_upload' | 'ingest_jobs' | 'content_reports' | 'submissions' | 'system_health' | 'system_services' | 'system_cache' | 'system_config' | 'system_maintenance' | 'system_control' | 'system_users_online' | 'system_queue' | 'system_admin_room' | 'system_stats_enhanced' | 'system_monitoring' | 'system_reports' | 'system_backup'

export interface AdminStore {
  stats: AdminStats | null
  users: AdminUser[]
  usersTotal: number
  requests: AdminRequestsResponse['requests']
  requestsTotal: number
  auditEvents: AuditEvent[]
  auditTotal: number
  activeTab: AdminTab
  loading: boolean
  initialized: boolean
  error: string | null
  _locks: Record<string, boolean>
  setStats: (stats: AdminStats | null) => void
  setUsers: (users: AdminUser[]) => void
  setRequests: (data: AdminRequestsResponse) => void
  setActiveTab: (tab: AdminTab) => void
  setLoading: (v: boolean) => void
  setInitialized: (v: boolean) => void
  setError: (e: string | null) => void
  fetchStats: () => Promise<void>
  fetchUsers: (page?: number, pageSize?: number) => Promise<void>
  fetchRequests: (page?: number, pageSize?: number, status?: string) => Promise<void>
  fetchAuditLog: (limit?: number) => Promise<void>
  toggleUserStatus: (userId: number) => Promise<void>
  toggleAdminRole: (userId: number) => Promise<void>
  updateRequestStatus: (requestId: string, status: string) => Promise<void>
}

export const useAdminStore = create<AdminStore>((set, get) => ({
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
  _locks: {},

  setStats: (stats) => set({ stats }),
  setUsers: (users) => set({ users }),
  setRequests: (data) => set({ requests: data.requests, requestsTotal: data.total }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setLoading: (loading) => set({ loading }),
  setInitialized: (v) => set({ initialized: v }),
  setError: (error) => set({ error }),

  fetchStats: async () => {
    set({ loading: true, error: null })
    try {
      const stats = await adminApi.getStats()
      set({ stats, loading: false, initialized: true })
    } catch (err) {
      let message = 'Failed to load admin stats'
      if (err instanceof ApiError) {
        message = err.code === ErrorCode.NETWORK_ERROR
          ? 'تعذر الاتصال بالخادم. تحقق من أن الخادم قيد التشغيل'
          : err.message
      } else if (err instanceof Error) {
        message = err.message
      }
      set({ error: message, loading: false, initialized: true })
    }
  },

  fetchUsers: async (page = 1, pageSize = 20) => {
    set({ loading: true, error: null })
    try {
      const response = await adminApi.getUsers(page, pageSize)
      set({ users: response.users, usersTotal: response.total, loading: false })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load users'
      set({ error: message, loading: false })
    }
  },

  fetchRequests: async (page = 1, pageSize = 20, status?: string) => {
    set({ loading: true, error: null })
    try {
      const response = await adminApi.getRequests(page, pageSize, status)
      set({ requests: response.requests, requestsTotal: response.total, loading: false })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load requests'
      set({ error: message, loading: false })
    }
  },

  fetchAuditLog: async (limit = 100) => {
    set({ loading: true, error: null })
    try {
      const response = await adminApi.getAuditLog(limit)
      set({ auditEvents: response.events, auditTotal: response.total, loading: false })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load audit log'
      set({ error: message, loading: false })
    }
  },

  toggleUserStatus: async (userId: number) => {
    const lockKey = `toggle-status-${userId}`
    if (get()._locks[lockKey]) return
    set({ _locks: { ...get()._locks, [lockKey]: true } })
    const previous = get().users
    set({
      users: previous.map((u) =>
        u.id === userId ? { ...u, is_active: !u.is_active } : u,
      ),
    })
    try {
      await adminApi.toggleUserStatus(userId)
    } catch (err) {
      set({ users: previous })
      const message = err instanceof Error ? err.message : 'Failed to toggle user status'
      set({ error: message })
    } finally {
      const { [lockKey]: _, ...rest } = get()._locks
      set({ _locks: rest })
    }
  },

  toggleAdminRole: async (userId: number) => {
    const lockKey = `toggle-admin-${userId}`
    if (get()._locks[lockKey]) return
    set({ _locks: { ...get()._locks, [lockKey]: true } })
    const previous = get().users
    set({
      users: previous.map((u) =>
        u.id === userId ? { ...u, is_admin: !u.is_admin } : u,
      ),
    })
    try {
      await adminApi.toggleAdminRole(userId)
    } catch (err) {
      set({ users: previous })
      const message = err instanceof Error ? err.message : 'Failed to toggle admin role'
      set({ error: message })
    } finally {
      const { [lockKey]: _, ...rest } = get()._locks
      set({ _locks: rest })
    }
  },

  updateRequestStatus: async (requestId: string, status: string) => {
    const lockKey = `update-request-${requestId}`
    if (get()._locks[lockKey]) return
    set({ _locks: { ...get()._locks, [lockKey]: true } })
    const previous = get().requests
    set({
      requests: previous.map((r) =>
        r.id === requestId ? { ...r, status } : r,
      ),
    })
    try {
      await adminApi.updateRequestStatus(requestId, status)
    } catch (err) {
      set({ requests: previous })
      const message = err instanceof Error ? err.message : 'Failed to update request'
      set({ error: message })
    } finally {
      const { [lockKey]: _, ...rest } = get()._locks
      set({ _locks: rest })
    }
  },
}))
