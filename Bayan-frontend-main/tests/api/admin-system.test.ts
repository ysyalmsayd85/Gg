import { describe, it, expect, vi, beforeEach } from 'vitest'
import { adminSystemApi } from '@/lib/api/admin-system'
import { adminSystemExtApi } from '@/lib/api/admin-system-extended'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('adminSystemApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getHealth calls GET /admin/system/health', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { status: 'healthy', services: [], timestamp: '2024-01-01T00:00:00Z' } })
    const result = await adminSystemApi.getHealth()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/health')
    expect(result.status).toBe('healthy')
  })

  it('getMetrics calls GET /admin/system/metrics', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { cpu_percent: 45 } })
    const result = await adminSystemApi.getMetrics()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/metrics')
    expect(result.cpu_percent).toBe(45)
  })

  it('getConfig calls GET /admin/system/config', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { app_name: 'Bayan', version: '1.0', environment: 'production', storage_backend: 's3', database_type: 'postgres', redis_configured: true, llm_primary_model: 'gpt4', llm_fallback_model: 'gpt35', cors_origins_count: 1, rate_limit_enabled: true, api_docs_exposed: false } })
    const result = await adminSystemApi.getConfig()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/config')
    expect(result.app_name).toBe('Bayan')
  })

  it('getCacheInfo calls GET /admin/system/cache', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { keys_total: 100, memory_used_human: '1MB', top_keys: [] } })
    const result = await adminSystemApi.getCacheInfo()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/cache')
    expect(result.keys_total).toBe(100)
  })

  it('flushCache calls POST /admin/system/cache/flush', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { success: true, message: 'Cache flushed' } })
    const result = await adminSystemApi.flushCache()
    expect(mockPost).toHaveBeenCalledWith('/admin/system/cache/flush')
    expect(result.success).toBe(true)
  })

  it('flushCachePattern calls POST /admin/system/cache/flush-pattern', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { success: true, message: 'Pattern flushed', keys_affected: 5 } })
    const result = await adminSystemApi.flushCachePattern('prefix:*')
    expect(mockPost).toHaveBeenCalledWith('/admin/system/cache/flush-pattern', { pattern: 'prefix:*' })
    expect(result.keys_affected).toBe(5)
  })

  it('getJobStats calls GET /admin/system/jobs', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { total: 10, pending: 2, running: 1, completed: 6, failed: 1 } })
    const result = await adminSystemApi.getJobStats()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/jobs')
    expect(result.total).toBe(10)
  })

  it('getAuditStats calls GET /admin/system/audit-stats', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { total_events: 500, events_today: 10, top_actions: [], recent_admin_actions: [] } })
    const result = await adminSystemApi.getAuditStats()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/audit-stats')
    expect(result.total_events).toBe(500)
  })

  it('getIngestionStats calls GET /admin/system/ingestion-stats', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { total_jobs: 100, pending: 10, processing: 5, completed: 80, failed: 5, needs_review: 0 } })
    const result = await adminSystemApi.getIngestionStats()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/ingestion-stats')
    expect(result.total_jobs).toBe(100)
  })

  it('purgeFailedJobs calls POST /admin/system/maintenance/purge-failed-jobs', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { success: true, message: 'Purged' } })
    const result = await adminSystemApi.purgeFailedJobs()
    expect(mockPost).toHaveBeenCalledWith('/admin/system/maintenance/purge-failed-jobs')
    expect(result.success).toBe(true)
  })

  it('cleanupSessions calls POST /admin/system/maintenance/cleanup-sessions', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { success: true, message: 'Cleaned' } })
    const result = await adminSystemApi.cleanupSessions()
    expect(mockPost).toHaveBeenCalledWith('/admin/system/maintenance/cleanup-sessions')
    expect(result.success).toBe(true)
  })

  it('vacuumDb calls POST /admin/system/maintenance/vacuum-db', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { success: true, message: 'Vacuumed' } })
    const result = await adminSystemApi.vacuumDb()
    expect(mockPost).toHaveBeenCalledWith('/admin/system/maintenance/vacuum-db')
    expect(result.success).toBe(true)
  })

  it('getStorage calls GET /admin/system/storage', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { total_gb: 100, used_gb: 40 } })
    const result = await adminSystemApi.getStorage()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/storage')
    expect(result.total_gb).toBe(100)
  })

  it('rebuildSearchIndex calls POST /admin/system/maintenance/rebuild-search-index', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { success: true, message: 'Index rebuilt' } })
    const result = await adminSystemApi.rebuildSearchIndex()
    expect(mockPost).toHaveBeenCalledWith('/admin/system/maintenance/rebuild-search-index')
    expect(result.success).toBe(true)
  })
})

describe('adminSystemExtApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getServices calls GET /admin/system/services', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { services: [{ name: 'api', enabled: true }] } })
    const result = await adminSystemExtApi.getServices()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/services')
    expect(result.services).toHaveLength(1)
  })

  it('toggleService calls POST /admin/system/services/{name}/toggle', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { service: 'api', enabled: false, message: 'Toggled' } })
    const result = await adminSystemExtApi.toggleService('api')
    expect(mockPost).toHaveBeenCalledWith('/admin/system/services/api/toggle')
    expect(result.enabled).toBe(false)
  })

  it('getUserPresence calls GET /admin/system/users/presence', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { total_users: 100, online_users: 10, offline_users: 90, active_sessions: 15, users: [] } })
    const result = await adminSystemExtApi.getUserPresence()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/users/presence')
    expect(result.total_users).toBe(100)
  })

  it('getQueueStatus calls GET /admin/system/queue', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { total_items: 50, queued: 10, processing: 5, fulfilled: 30, failed: 5, recent_items: [] } })
    const result = await adminSystemExtApi.getQueueStatus()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/queue')
    expect(result.total_items).toBe(50)
  })

  it('getAdminPermissions calls GET /admin/system/admin-room/permissions', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: [{ user_id: 'u1', name: 'Admin', email: 'admin@b.com', roles: [], permissions: ['*'] }] })
    const result = await adminSystemExtApi.getAdminPermissions()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/admin-room/permissions')
    expect(result).toHaveLength(1)
  })

  it('assignRole calls POST /admin/system/admin-room/assign', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { success: true } })
    const result = await adminSystemExtApi.assignRole('u1', 'admin')
    expect(mockPost).toHaveBeenCalledWith('/admin/system/admin-room/assign', { user_id: 'u1', role_slug: 'admin' })
    expect(result).toEqual({ success: true })
  })

  it('revokeRole calls POST /admin/system/admin-room/revoke', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { success: true } })
    const result = await adminSystemExtApi.revokeRole('u1', 'admin')
    expect(mockPost).toHaveBeenCalledWith('/admin/system/admin-room/revoke', { user_id: 'u1', role_slug: 'admin' })
    expect(result).toEqual({ success: true })
  })

  it('getAdminAudit calls GET /admin/system/admin-room/audit', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { changes: [], total: 0 } })
    const result = await adminSystemExtApi.getAdminAudit()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/admin-room/audit')
    expect(result.total).toBe(0)
  })

  it('getStatsOverview calls GET /admin/system/stats-overview', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { total_users: 100, total_books: 50, total_reviews: 200, total_requests: 30, new_users_today: 5, books_added_today: 2, active_sessions: 20, queue_depth: 3, storage_used_gb: 10, storage_free_gb: 90 } })
    const result = await adminSystemExtApi.getStatsOverview()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/stats-overview')
    expect(result.total_users).toBe(100)
  })

  it('getMonitoringRules calls GET /admin/system/monitoring/rules', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: [{ id: 'r1', name: 'CPU alert', metric: 'cpu', threshold: 90, enabled: true, last_triggered: null }] })
    const result = await adminSystemExtApi.getMonitoringRules()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/monitoring/rules')
    expect(result).toHaveLength(1)
  })

  it('createMonitoringRule calls POST /admin/system/monitoring/rules', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { id: 'r2', name: 'Memory alert', metric: 'memory', threshold: 95, enabled: true, last_triggered: null } })
    const result = await adminSystemExtApi.createMonitoringRule({ name: 'Memory alert', metric: 'memory', threshold: 95, enabled: true })
    expect(mockPost).toHaveBeenCalledWith('/admin/system/monitoring/rules', { name: 'Memory alert', metric: 'memory', threshold: 95, enabled: true })
    expect(result.id).toBe('r2')
  })

  it('deleteMonitoringRule calls DELETE /admin/system/monitoring/rules/{id}', async () => {
    const mockDelete = vi.mocked(apiClient.delete)
    mockDelete.mockResolvedValue({ data: { success: true } })
    const result = await adminSystemExtApi.deleteMonitoringRule('r1')
    expect(mockDelete).toHaveBeenCalledWith('/admin/system/monitoring/rules/r1')
    expect(result).toEqual({ success: true })
  })

  it('getMonitoringAlerts calls GET /admin/system/monitoring/alerts', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: [{ id: 'a1', severity: 'critical' }] })
    const result = await adminSystemExtApi.getMonitoringAlerts()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/monitoring/alerts')
    expect(result).toHaveLength(1)
  })

  it('getReportConfig calls GET /admin/system/reports/types', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { report_types: [], generated_reports: [] } })
    const result = await adminSystemExtApi.getReportConfig()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/reports/types')
    expect(result.report_types).toEqual([])
  })

  it('generateReport calls POST /admin/system/reports/generate', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { id: 'rpt1', type: 'users', generated_at: '2024-01-01T00:00:00Z', status: 'completed' } })
    const result = await adminSystemExtApi.generateReport('users')
    expect(mockPost).toHaveBeenCalledWith('/admin/system/reports/generate', null, { params: { report_type: 'users' } })
    expect(result.id).toBe('rpt1')
  })

  it('getBackupStatus calls GET /admin/system/backup/status', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { last_backup: '2024-01-01T00:00:00Z', backup_size_mb: 500, backup_location: 's3://', auto_backup_enabled: true, backup_frequency: 'daily', available_backups: [] } })
    const result = await adminSystemExtApi.getBackupStatus()
    expect(mockGet).toHaveBeenCalledWith('/admin/system/backup/status')
    expect(result.auto_backup_enabled).toBe(true)
  })

  it('createBackup calls POST /admin/system/backup/create', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { success: true } })
    const result = await adminSystemExtApi.createBackup('pre-upgrade')
    expect(mockPost).toHaveBeenCalledWith('/admin/system/backup/create', { backup_name: 'pre-upgrade' })
    expect(result).toEqual({ success: true })
  })

  it('toggleAutoBackup calls POST /admin/system/backup/toggle-auto', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { auto_backup_enabled: false } })
    const result = await adminSystemExtApi.toggleAutoBackup()
    expect(mockPost).toHaveBeenCalledWith('/admin/system/backup/toggle-auto')
    expect(result).toEqual({ auto_backup_enabled: false })
  })

  it('restoreBackup calls POST /admin/system/backup/restore/{name}', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { success: true, message: 'Restored' } })
    const result = await adminSystemExtApi.restoreBackup('backup_2024')
    expect(mockPost).toHaveBeenCalledWith('/admin/system/backup/restore/backup_2024')
    expect(result.success).toBe(true)
  })

  it('downloadBackup calls GET /admin/system/backup/download/{name}', async () => {
    const mockGet = vi.mocked(apiClient.get)
    const blob = new Blob(['data'])
    mockGet.mockResolvedValue({ data: blob } as any)
    const result = await adminSystemExtApi.downloadBackup('backup_2024')
    expect(mockGet).toHaveBeenCalledWith('/admin/system/backup/download/backup_2024', { responseType: 'blob' })
    expect(result).toBe(blob)
  })
})
