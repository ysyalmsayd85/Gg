'use client'

import dynamic from 'next/dynamic'

export const TabSpinner = () => (
  <div className="flex items-center justify-center py-20">
    <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
  </div>
)

export const BulkUploadTab = dynamic(() => import('@/components/admin/bulk-upload-tab').then(m => ({ default: m.BulkUploadTab })), { loading: TabSpinner })
export const IngestJobsTab = dynamic(() => import('@/components/admin/ingest-jobs-tab').then(m => ({ default: m.IngestJobsTab })), { loading: TabSpinner })
export const ContentReportsTab = dynamic(() => import('@/components/admin/content-reports-tab').then(m => ({ default: m.ContentReportsTab })), { loading: TabSpinner })
export const SubmissionsTab = dynamic(() => import('@/components/admin/submissions-tab').then(m => ({ default: m.SubmissionsTab })), { loading: TabSpinner })
export const SystemHealthTab = dynamic(() => import('@/components/admin/system-health-tab').then(m => ({ default: m.SystemHealthTab })), { loading: TabSpinner })
export const SystemServicesTab = dynamic(() => import('@/components/admin/system-services-tab').then(m => ({ default: m.SystemServicesTab })), { loading: TabSpinner })
export const SystemCacheTab = dynamic(() => import('@/components/admin/system-cache-tab').then(m => ({ default: m.SystemCacheTab })), { loading: TabSpinner })
export const SystemConfigTab = dynamic(() => import('@/components/admin/system-config-tab').then(m => ({ default: m.SystemConfigTab })), { loading: TabSpinner })
export const SystemMaintenanceTab = dynamic(() => import('@/components/admin/system-maintenance-tab').then(m => ({ default: m.SystemMaintenanceTab })), { loading: TabSpinner })
export const SystemControlTab = dynamic(() => import('@/components/admin/system-control-tab').then(m => ({ default: m.SystemControlTab })), { loading: TabSpinner })
export const SystemUsersTab = dynamic(() => import('@/components/admin/system-users-tab').then(m => ({ default: m.SystemUsersTab })), { loading: TabSpinner })
export const SystemQueueTab = dynamic(() => import('@/components/admin/system-queue-tab').then(m => ({ default: m.SystemQueueTab })), { loading: TabSpinner })
export const SystemAdminRoomTab = dynamic(() => import('@/components/admin/system-admin-room-tab').then(m => ({ default: m.SystemAdminRoomTab })), { loading: TabSpinner })
export const SystemStatsEnhancedTab = dynamic(() => import('@/components/admin/system-stats-enhanced-tab').then(m => ({ default: m.SystemStatsEnhancedTab })), { loading: TabSpinner })
export const SystemMonitoringTab = dynamic(() => import('@/components/admin/system-monitoring-tab').then(m => ({ default: m.SystemMonitoringTab })), { loading: TabSpinner })
export const SystemReportsTab = dynamic(() => import('@/components/admin/system-reports-tab').then(m => ({ default: m.SystemReportsTab })), { loading: TabSpinner })
export const SystemBackupTab = dynamic(() => import('@/components/admin/system-backup-tab').then(m => ({ default: m.SystemBackupTab })), { loading: TabSpinner })
export const RolesTab = dynamic(() => import('@/components/admin/roles-tab').then(m => ({ default: m.RolesTab })), { loading: TabSpinner })
