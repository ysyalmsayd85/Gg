'use client'

import apiClient from './client'

const BASE = '/admin/system'

export type ServiceToggle = { service: string; enabled: boolean; message: string }
export type ServiceStatus = { name: string; enabled: boolean }
export type ServiceStatusList = { services: ServiceStatus[] }
export type UserPresence = {
  user_id: string; name: string; email: string; is_online: boolean;
  last_seen: string | null; session_count: number; ip_address: string | null;
}
export type UserPresenceStats = {
  total_users: number; online_users: number; offline_users: number;
  active_sessions: number; users: UserPresence[];
}
export type QueueStatus = {
  total_items: number; queued: number; processing: number; fulfilled: number;
  failed: number; recent_items: Record<string, unknown>[];
}
/**
 * A role as returned by `GET /admin/system/admin-room/permissions`. The
 * backend builds these rows from the `roles` table and serialises `id` as a
 * string, so `RbacRole`'s numeric id does not apply here — assignments are
 * mirrored by **slug**, which is the stable public identifier.
 */
export type AdminRoomRole = { id: string; name: string; slug: string }
export type AdminPermission = {
  user_id: string; name: string; email: string;
  roles: AdminRoomRole[]; permissions: string[];
}
export type AdminChange = {
  actor: string; action: string; target: string;
  timestamp: string; details?: Record<string, unknown>;
}
export type AdminChangeLog = { changes: AdminChange[]; total: number }
export type SystemStatsOverview = {
  total_users: number; total_books: number; total_reviews: number;
  total_requests: number; new_users_today: number; books_added_today: number;
  active_sessions: number; queue_depth: number;
  storage_used_gb: number | null; storage_free_gb: number | null;
}
export type MonitoringRule = {
  id: string; name: string; metric: string; threshold: number;
  enabled: boolean; last_triggered: string | null;
}
export type ReportType = { id: string; name: string; description: string }
export type GeneratedReport = {
  id: string; type: string; generated_at: string; status: string;
  summary?: Record<string, unknown>;
}
export type ReportConfig = { report_types: ReportType[]; generated_reports: GeneratedReport[] }
export type BackupStatus = {
  last_backup: string | null; backup_size_mb: number | null;
  backup_location: string | null; auto_backup_enabled: boolean;
  backup_frequency: string | null; available_backups: Record<string, unknown>[];
}

export const adminSystemExtApi = {
  getServices: () => apiClient.get<ServiceStatusList>(`${BASE}/services`).then(r => r.data),
  toggleService: (name: string) => apiClient.post<ServiceToggle>(`${BASE}/services/${name}/toggle`).then(r => r.data),
  getUserPresence: () => apiClient.get<UserPresenceStats>(`${BASE}/users/presence`).then(r => r.data),
  getQueueStatus: () => apiClient.get<QueueStatus>(`${BASE}/queue`).then(r => r.data),
  getAdminPermissions: () => apiClient.get<AdminPermission[]>(`${BASE}/admin-room/permissions`).then(r => r.data),
  assignRole: (userId: string, roleSlug: string) => apiClient.post(`${BASE}/admin-room/assign`, { user_id: userId, role_slug: roleSlug }).then(r => r.data),
  revokeRole: (userId: string, roleSlug: string) => apiClient.post(`${BASE}/admin-room/revoke`, { user_id: userId, role_slug: roleSlug }).then(r => r.data),
  getAdminAudit: () => apiClient.get<AdminChangeLog>(`${BASE}/admin-room/audit`).then(r => r.data),
  getStatsOverview: () => apiClient.get<SystemStatsOverview>(`${BASE}/stats-overview`).then(r => r.data),
  getMonitoringRules: () => apiClient.get<MonitoringRule[]>(`${BASE}/monitoring/rules`).then(r => r.data),
  createMonitoringRule: (rule: { name: string; metric: string; threshold: number; enabled: boolean }) =>
    apiClient.post<MonitoringRule>(`${BASE}/monitoring/rules`, rule).then(r => r.data),
  deleteMonitoringRule: (id: string) => apiClient.delete(`${BASE}/monitoring/rules/${id}`).then(r => r.data),
  getMonitoringAlerts: () => apiClient.get<Record<string, unknown>[]>(`${BASE}/monitoring/alerts`).then(r => r.data),
  getReportConfig: () => apiClient.get<ReportConfig>(`${BASE}/reports/types`).then(r => r.data),
  generateReport: (type: string) => apiClient.post<GeneratedReport>(`${BASE}/reports/generate`, null, { params: { report_type: type } }).then(r => r.data),
  getBackupStatus: () => apiClient.get<BackupStatus>(`${BASE}/backup/status`).then(r => r.data),
  createBackup: (name?: string) => apiClient.post<Record<string, unknown>>(`${BASE}/backup/create`, { backup_name: name }).then(r => r.data),
  toggleAutoBackup: () => apiClient.post<Record<string, unknown>>(`${BASE}/backup/toggle-auto`).then(r => r.data),
  restoreBackup: (backupName: string) => apiClient.post<{ success: boolean; message: string }>(`${BASE}/backup/restore/${encodeURIComponent(backupName)}`).then(r => r.data),
  downloadBackup: (backupName: string) => apiClient.get<Blob>(`${BASE}/backup/download/${encodeURIComponent(backupName)}`, { responseType: 'blob' }).then(r => r.data),
}
