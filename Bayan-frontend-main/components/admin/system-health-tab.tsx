'use client'

import { useState, useEffect, useCallback } from 'react'
import { Heart, Activity, Cpu, HardDrive, Database, RefreshCw, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemApi, type SystemHealth, type SystemMetrics } from '@/lib/api/admin-system'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { ProgressBar, StatusBadge, TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

const HEALTH_STATUS_COLORS: Record<string, string> = {
  healthy: 'bg-green-500/15 text-green-600',
  degraded: 'bg-yellow-500/15 text-yellow-600',
}

function ServiceStatusIcon({ status }: { status: string }) {
  if (status === 'healthy') return <Heart className="size-4 text-green-500" aria-hidden="true" />
  if (status === 'degraded') return <Activity className="size-4 text-yellow-500" aria-hidden="true" />
  return <Activity className="size-4 text-red-500" aria-hidden="true" />
}

function formatUptime(seconds?: number): string {
  if (!seconds) return '—'
  const days = Math.floor(seconds / 86400)
  const hrs = Math.floor((seconds % 86400) / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  if (days > 0) return `${days}d ${hrs}h ${mins}m`
  if (hrs > 0) return `${hrs}h ${mins}m`
  return `${mins}m`
}

export function SystemHealthTab({ t, language }: { t: TFunction; language: string }) {
  const [health, setHealth] = useState<SystemHealth | null>(null)
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    setErrorMessage(null)
    try {
      const healthData = await adminSystemApi.getHealth()
      setHealth(healthData)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('admin.failed_to_load_health')
      setErrorMessage(msg)
      toast.error(t('admin.failed_to_load_health'))
      setLoading(false)
      setRefreshing(false)
      return
    }

    // Metrics are supplementary: a failure there must not blank out health.
    try {
      setMetrics(await adminSystemApi.getMetrics())
    } catch {
      setMetrics(null)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => { fetchData() }, [fetchData])

  if (loading) {
    return <TabLoading t={t} />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('admin.system_health_desc')}</p>
        <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
      </div>

      {health && (
        <div className="glass-strong rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Heart className="size-5 text-primary" />
              <h3 className="font-heading text-lg font-bold text-foreground glass-text-strong">{t('admin.overall_status')}</h3>
            </div>
            <StatusBadge status={health.status} colors={HEALTH_STATUS_COLORS} defaultColor="bg-red-500/15 text-red-600" />
          </div>
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <span className="glass-text">{t('admin.uptime')}: {formatUptime(health.uptime_seconds)}</span>
            <span className="glass-text">{t('admin.last_check')}: {new Date(health.timestamp).toLocaleString(getIntlLocale(language))}</span>
          </div>
        </div>
      )}

      {health?.services && health.services.length > 0 && (
        <div>
          <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.services')}</h4>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {health.services.map((svc) => (
              <div key={svc.name} className="glass rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ServiceStatusIcon status={svc.status} />
                    <span className="text-sm font-medium text-foreground glass-text">{svc.name}</span>
                  </div>
                  <StatusBadge status={svc.status} colors={HEALTH_STATUS_COLORS} defaultColor="bg-red-500/15 text-red-600" />
                </div>
                {svc.latency_ms !== undefined && (
                  <p className="text-xs text-muted-foreground glass-text">
                    {svc.latency_ms}ms
                  </p>
                )}
                {svc.message && (
                  <p className="text-xs text-destructive">{svc.message}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {metrics && (
        <div>
          <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.resource_metrics')}</h4>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {metrics.cpu_percent != null && (
              <div className="glass rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Cpu className="size-4 text-primary" />
                  <span className="text-sm font-medium text-foreground glass-text">CPU</span>
                </div>
                <div className="flex items-end justify-between">
                  <span className="text-2xl font-bold text-foreground glass-text-strong">{metrics.cpu_percent.toFixed(1)}%</span>
                </div>
                <ProgressBar percent={metrics.cpu_percent} label="CPU" />
              </div>
            )}

            {metrics.memory_percent != null && (
              <div className="glass rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Activity className="size-4 text-primary" />
                  <span className="text-sm font-medium text-foreground glass-text">{t('admin.memory')}</span>
                </div>
                <div className="flex items-end justify-between">
                  <span className="text-2xl font-bold text-foreground glass-text-strong">{metrics.memory_percent.toFixed(1)}%</span>
                  <span className="text-xs text-muted-foreground glass-text">
                    {metrics.memory_used_mb?.toFixed(0)} / {metrics.memory_total_mb?.toFixed(0)} MB
                  </span>
                </div>
                <ProgressBar percent={metrics.memory_percent} label={t('admin.memory')} />
              </div>
            )}

            {metrics.disk_percent != null && (
              <div className="glass rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <HardDrive className="size-4 text-primary" />
                  <span className="text-sm font-medium text-foreground glass-text">{t('admin.disk')}</span>
                </div>
                <div className="flex items-end justify-between">
                  <span className="text-2xl font-bold text-foreground glass-text-strong">{metrics.disk_percent.toFixed(1)}%</span>
                  <span className="text-xs text-muted-foreground glass-text">
                    {metrics.disk_used_gb?.toFixed(1)} / {(metrics.disk_used_gb ?? 0) + (metrics.disk_free_gb ?? 0)} GB
                  </span>
                </div>
                <ProgressBar percent={metrics.disk_percent} label={t('admin.disk')} />
              </div>
            )}

            {metrics.process_threads != null && (
              <div className="glass rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Zap className="size-4 text-primary" />
                  <span className="text-sm font-medium text-foreground glass-text">{t('admin.process')}</span>
                </div>
                <div className="flex items-end justify-between">
                  <span className="text-2xl font-bold text-foreground glass-text-strong">{metrics.process_threads}</span>
                  <span className="text-xs text-muted-foreground glass-text">{t('admin.threads')}</span>
                </div>
                {metrics.process_resident_mb != null && (
                  <p className="text-xs text-muted-foreground glass-text">
                    {t('admin.resident')}: {metrics.process_resident_mb?.toFixed(1)} MB
                  </p>
                )}
              </div>
            )}

            {metrics.db_pool_size != null && (
              <div className="glass rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Database className="size-4 text-primary" />
                  <span className="text-sm font-medium text-foreground glass-text">{t('admin.db_pool')}</span>
                </div>
                <div className="flex items-end justify-between">
                  <span className="text-2xl font-bold text-foreground glass-text-strong">{metrics.db_pool_checked_out ?? 0} / {metrics.db_pool_size}</span>
                  <span className="text-xs text-muted-foreground glass-text">{t('admin.active_connections')}</span>
                </div>
                <p className="text-xs text-muted-foreground glass-text">
                  {t('admin.checked_in')}: {metrics.db_pool_checked_in ?? 0}
                </p>
              </div>
            )}

            {metrics.redis_connected_clients != null && (
              <div className="glass rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Database className="size-4 text-primary" />
                  <span className="text-sm font-medium text-foreground glass-text">Redis</span>
                </div>
                <div className="flex items-end justify-between">
                  <span className="text-2xl font-bold text-foreground glass-text-strong">{metrics.redis_connected_clients}</span>
                  <span className="text-xs text-muted-foreground glass-text">{t('admin.connected_clients')}</span>
                </div>
                {metrics.redis_used_memory_human && (
                  <p className="text-xs text-muted-foreground glass-text">
                    {t('admin.memory_used')}: {metrics.redis_used_memory_human}
                  </p>
                )}
                {metrics.redis_keyspace_hits != null && metrics.redis_keyspace_misses != null && (
                  <p className="text-xs text-muted-foreground glass-text">
                    {t('admin.hit_rate')}: {metrics.redis_keyspace_hits + metrics.redis_keyspace_misses > 0
                      ? ((metrics.redis_keyspace_hits / (metrics.redis_keyspace_hits + metrics.redis_keyspace_misses)) * 100).toFixed(1)
                      : '—'}%
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {errorMessage && !health && !metrics && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Activity className="mb-3 size-10 text-destructive" />
          <h3 className="font-heading text-lg font-bold text-foreground">
            {t('admin.failed_to_load_health')}
          </h3>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {errorMessage}
          </p>
          <button
            type="button"
            onClick={() => fetchData(true)}
            className="mt-4 flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110"
          >
            <RefreshCw className="size-4" />
            {t('common.retry')}
          </button>
        </div>
      )}

      {!errorMessage && !health && !metrics && (
        <TabEmptyState
          icon={Activity}
          title={t('admin.no_health_data')}
          description={t('admin.no_health_data_desc')}
        />
      )}
    </div>
  )
}
