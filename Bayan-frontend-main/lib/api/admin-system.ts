'use client'

import apiClient from './client'

const BASE = '/admin/system'

export type ServiceHealth = { name: string; status: string; latency_ms?: number; message?: string }
export type SystemHealth = { status: string; services: ServiceHealth[]; uptime_seconds?: number; timestamp: string }
/**
 * Every metric is nullable: the backend degrades individual collectors to `null`
 * (e.g. CPU/memory when the optional `psutil` dependency is absent) instead of
 * failing the whole endpoint.
 */
export type SystemMetrics = {
  cpu_percent?: number | null; memory_used_mb?: number | null; memory_total_mb?: number | null; memory_percent?: number | null;
  disk_used_gb?: number | null; disk_free_gb?: number | null; disk_percent?: number | null;
  db_pool_size?: number | null; db_pool_checked_in?: number | null; db_pool_checked_out?: number | null;
  redis_connected_clients?: number | null; redis_used_memory_human?: string | null;
  redis_keyspace_hits?: number | null; redis_keyspace_misses?: number | null;
  process_threads?: number | null; process_resident_mb?: number | null;
}
export type CacheInfo = { keys_total: number; memory_used_human: string; hit_rate?: number; top_keys: Record<string, unknown>[] }
export type CacheOpResult = { success: boolean; message: string; keys_affected?: number }
export type SystemConfig = {
  app_name: string; version: string; environment: string; storage_backend: string;
  database_type: string; redis_configured: boolean; llm_primary_model: string;
  llm_fallback_model: string; cors_origins_count: number; rate_limit_enabled: boolean; api_docs_exposed: boolean;
}
export type AuditStats = {
  total_events: number; events_today: number;
  top_actions: Record<string, unknown>[]; recent_admin_actions: Record<string, unknown>[]
}
export type IngestionStats = {
  total_jobs: number; pending: number; processing: number; completed: number; failed: number; needs_review: number;
}
export type JobStats = { total: number; pending: number; running: number; completed: number; failed: number }
export type MaintenanceResult = { success: boolean; message: string; details?: Record<string, unknown> }

export const adminSystemApi = {
  getHealth: () => apiClient.get<SystemHealth>(`${BASE}/health`).then(r => r.data),
  getMetrics: () => apiClient.get<SystemMetrics>(`${BASE}/metrics`).then(r => r.data),
  getConfig: () => apiClient.get<SystemConfig>(`${BASE}/config`).then(r => r.data),
  getCacheInfo: () => apiClient.get<CacheInfo>(`${BASE}/cache`).then(r => r.data),
  flushCache: () => apiClient.post<CacheOpResult>(`${BASE}/cache/flush`).then(r => r.data),
  flushCachePattern: (pattern: string) => apiClient.post<CacheOpResult>(`${BASE}/cache/flush-pattern`, { pattern }).then(r => r.data),
  getJobStats: () => apiClient.get<JobStats>(`${BASE}/jobs`).then(r => r.data),
  getAuditStats: () => apiClient.get<AuditStats>(`${BASE}/audit-stats`).then(r => r.data),
  getIngestionStats: () => apiClient.get<IngestionStats>(`${BASE}/ingestion-stats`).then(r => r.data),
  purgeFailedJobs: () => apiClient.post<MaintenanceResult>(`${BASE}/maintenance/purge-failed-jobs`).then(r => r.data),
  cleanupSessions: () => apiClient.post<MaintenanceResult>(`${BASE}/maintenance/cleanup-sessions`).then(r => r.data),
  vacuumDb: () => apiClient.post<MaintenanceResult>(`${BASE}/maintenance/vacuum-db`).then(r => r.data),
  getStorage: () => apiClient.get<Record<string, unknown>>(`${BASE}/storage`).then(r => r.data),
  rebuildSearchIndex: () => apiClient.post<MaintenanceResult>(`${BASE}/maintenance/rebuild-search-index`).then(r => r.data),
}
