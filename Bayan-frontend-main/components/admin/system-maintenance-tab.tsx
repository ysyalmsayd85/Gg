'use client'

import { useState, useEffect, useCallback } from 'react'
import { HardDrive, AlertTriangle, Database, Trash2, Search, Shield } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemApi, type AuditStats, type MaintenanceResult } from '@/lib/api/admin-system'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { ConfigItem, TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

type ActionKey = 'vacuum' | 'sessions' | 'search-index'

export function SystemMaintenanceTab({ t, language }: { t: TFunction; language: string }) {
  const [storage, setStorage] = useState<Record<string, unknown> | null>(null)
  const [auditStats, setAuditStats] = useState<AuditStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [actionLoading, setActionLoading] = useState<ActionKey | null>(null)
  const [confirmAction, setConfirmAction] = useState<ActionKey | null>(null)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const [storageData, auditData] = await Promise.all([
        adminSystemApi.getStorage(),
        adminSystemApi.getAuditStats(),
      ])
      setStorage(storageData)
      setAuditStats(auditData)
    } catch {
      toast.error(t('admin.failed_to_load_maintenance'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => { fetchData() }, [fetchData])

  const executeAction = useCallback(async (action: ActionKey) => {
    setActionLoading(action)
    setConfirmAction(null)
    try {
      let result: MaintenanceResult
      switch (action) {
        case 'vacuum':
          result = await adminSystemApi.vacuumDb()
          break
        case 'sessions':
          result = await adminSystemApi.cleanupSessions()
          break
        case 'search-index':
          result = await adminSystemApi.rebuildSearchIndex()
          break
        default:
          return
      }
      toast.success(result.message)
      fetchData(true)
    } catch {
      const errKey = `admin.failed_to_run_${action.replace('-', '_')}`
      toast.error(t(errKey) || t('admin.action_failed'))
    } finally {
      setActionLoading(null)
    }
  }, [fetchData, t])

  const formatStorageValue = (key: string, value: unknown): string => {
    if (typeof value === 'number') {
      if (key.includes('bytes') || key.includes('size')) {
        if (value > 1073741824) return `${(value / 1073741824).toFixed(2)} GB`
        if (value > 1048576) return `${(value / 1048576).toFixed(2)} MB`
        if (value > 1024) return `${(value / 1024).toFixed(2)} KB`
        return `${value} B`
      }
      return value.toLocaleString(getIntlLocale(language))
    }
    if (typeof value === 'boolean') return value ? t('common.yes') : t('common.no')
    if (value === null || value === undefined) return '—'
    return String(value)
  }

  if (loading) {
    return <TabLoading t={t} />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('admin.maintenance_desc')}</p>
        <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
      </div>

      {storage && Object.keys(storage).length > 0 && (
        <div className="glass-strong rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 mb-2">
            <HardDrive className="size-4 text-primary" />
            <h4 className="font-heading text-sm font-bold text-foreground glass-text-strong">{t('admin.storage_stats')}</h4>
          </div>
          {Object.entries(storage).map(([key, value]) => (
            <ConfigItem key={key} label={key} value={formatStorageValue(key, value)} />
          ))}
        </div>
      )}

      {auditStats && (
        <div className="glass-strong rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 mb-2">
            <Shield className="size-4 text-primary" />
            <h4 className="font-heading text-sm font-bold text-foreground glass-text-strong">{t('admin.audit_stats')}</h4>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-accent/20 px-4 py-3">
              <span className="text-sm text-muted-foreground glass-text">{t('admin.total_events')}</span>
              <p className="mt-1 text-2xl font-bold text-foreground glass-text-strong">{auditStats.total_events.toLocaleString(getIntlLocale(language))}</p>
            </div>
            <div className="rounded-xl bg-accent/20 px-4 py-3">
              <span className="text-sm text-muted-foreground glass-text">{t('admin.events_today')}</span>
              <p className="mt-1 text-2xl font-bold text-foreground glass-text-strong">{auditStats.events_today.toLocaleString(getIntlLocale(language))}</p>
            </div>
          </div>

          {auditStats.top_actions && auditStats.top_actions.length > 0 && (
            <div>
              <h5 className="mb-2 text-xs font-medium text-muted-foreground glass-text">{t('admin.top_actions')}</h5>
              <div className="space-y-1">
                {auditStats.top_actions.map((action, i) => (
                  <div key={i} className="flex items-center justify-between rounded-xl bg-accent/10 px-4 py-2">
                    <span className="text-sm text-foreground glass-text">{String(action.action ?? action.name ?? '—')}</span>
                    <span className="text-xs font-medium text-muted-foreground glass-text">{String(action.count ?? '')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="glass-strong rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-primary" />
          <h4 className="font-heading text-sm font-bold text-foreground glass-text-strong">{t('admin.maintenance_actions')}</h4>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-border/60 p-4">
            <div>
              <h5 className="text-sm font-bold text-foreground glass-text-strong">{t('admin.vacuum_db')}</h5>
              <p className="text-xs text-muted-foreground glass-text">{t('admin.vacuum_db_desc')}</p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmAction('vacuum')}
              disabled={actionLoading === 'vacuum'}
              className="flex items-center gap-2 rounded-xl bg-accent/30 px-4 py-2 text-sm font-bold text-foreground hover:bg-accent/60 disabled:opacity-50 glass-text-strong"
            >
              {actionLoading === 'vacuum' ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              ) : (
                <Database className="size-4" />
              )}
              {t('admin.run')}
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border/60 p-4">
            <div>
              <h5 className="text-sm font-bold text-foreground glass-text-strong">{t('admin.cleanup_sessions')}</h5>
              <p className="text-xs text-muted-foreground glass-text">{t('admin.cleanup_sessions_desc')}</p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmAction('sessions')}
              disabled={actionLoading === 'sessions'}
              className="flex items-center gap-2 rounded-xl bg-accent/30 px-4 py-2 text-sm font-bold text-foreground hover:bg-accent/60 disabled:opacity-50 glass-text-strong"
            >
              {actionLoading === 'sessions' ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              ) : (
                <Trash2 className="size-4" />
              )}
              {t('admin.run')}
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border/60 p-4">
            <div>
              <h5 className="text-sm font-bold text-foreground glass-text-strong">{t('admin.rebuild_search_index')}</h5>
              <p className="text-xs text-muted-foreground glass-text">{t('admin.rebuild_search_index_desc')}</p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmAction('search-index')}
              disabled={actionLoading === 'search-index'}
              className="flex items-center gap-2 rounded-xl bg-accent/30 px-4 py-2 text-sm font-bold text-foreground hover:bg-accent/60 disabled:opacity-50 glass-text-strong"
            >
              {actionLoading === 'search-index' ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              ) : (
                <Search className="size-4" />
              )}
              {t('admin.run')}
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-destructive" />
          <h4 className="font-heading text-sm font-bold text-destructive">{t('admin.danger_zone')}</h4>
        </div>
        <p className="text-xs text-muted-foreground">{t('admin.danger_zone_desc')}</p>
      </div>

      {!storage && !auditStats && (
        <TabEmptyState
          icon={HardDrive}
          title={t('admin.no_maintenance_data')}
          description={t('admin.no_maintenance_data_desc')}
        />
      )}

      <Dialog open={confirmAction !== null} onOpenChange={() => setConfirmAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.confirm_action')}</DialogTitle>
            <DialogDescription>
              {confirmAction === 'vacuum' && t('admin.confirm_vacuum_desc')}
              {confirmAction === 'sessions' && t('admin.confirm_sessions_desc')}
              {confirmAction === 'search-index' && t('admin.confirm_search_index_desc')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmAction(null)}
              disabled={actionLoading !== null}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant={confirmAction === 'vacuum' ? 'destructive' : 'default'}
              onClick={() => confirmAction && executeAction(confirmAction)}
              disabled={actionLoading !== null}
            >
              {actionLoading !== null ? t('common.loading') : t('admin.run')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
