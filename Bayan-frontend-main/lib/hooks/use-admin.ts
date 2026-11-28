'use client'

import { useEffect } from 'react'
import { useAdminStore } from '@/lib/stores/admin-store'

/**
 * Hook for admin dashboard data and actions.
 *
 * **Authorization posture (T4.3):** All admin/tier enforcement MUST be
 * performed server-side. The `enabled` flag gates privileged data prefetch
 * so that non-admin users never trigger `/admin/*` API calls. The frontend
 * `isAdmin` check is purely cosmetic — a determined user can bypass it,
 * but the backend must reject unauthorized requests independently.
 */
export function useAdmin({ enabled = true }: { enabled?: boolean } = {}) {
  const initialized = useAdminStore(s => s.initialized)
  const fetchStats = useAdminStore(s => s.fetchStats)
  const stats = useAdminStore(s => s.stats)
  const users = useAdminStore(s => s.users)
  const usersTotal = useAdminStore(s => s.usersTotal)
  const requests = useAdminStore(s => s.requests)
  const requestsTotal = useAdminStore(s => s.requestsTotal)
  const auditEvents = useAdminStore(s => s.auditEvents)
  const auditTotal = useAdminStore(s => s.auditTotal)
  const activeTab = useAdminStore(s => s.activeTab)
  const loading = useAdminStore(s => s.loading)
  const error = useAdminStore(s => s.error)
  const setActiveTab = useAdminStore(s => s.setActiveTab)
  const fetchUsers = useAdminStore(s => s.fetchUsers)
  const fetchRequests = useAdminStore(s => s.fetchRequests)
  const fetchAuditLog = useAdminStore(s => s.fetchAuditLog)
  const toggleUserStatus = useAdminStore(s => s.toggleUserStatus)
  const toggleAdminRole = useAdminStore(s => s.toggleAdminRole)
  const updateRequestStatus = useAdminStore(s => s.updateRequestStatus)

  useEffect(() => {
    if (!enabled || initialized) return
    fetchStats()
  }, [enabled, initialized, fetchStats])

  return {
    stats,
    users,
    usersTotal,
    requests,
    requestsTotal,
    auditEvents,
    auditTotal,
    activeTab,
    loading,
    error,
    setActiveTab,
    fetchUsers,
    fetchRequests,
    fetchAuditLog,
    toggleUserStatus,
    toggleAdminRole,
    updateRequestStatus,
  }
}
