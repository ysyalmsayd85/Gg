'use client'

import { useState, useEffect, useCallback } from 'react'
import { Radar, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemExtApi, type MonitoringRule } from '@/lib/api/admin-system-extended'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

const METRIC_OPTIONS = [
  'error_rate',
  'queue_depth',
  'response_time',
  'disk_usage',
  'memory_usage',
  'failed_jobs',
]

export function SystemMonitoringTab({ t, language }: { t: TFunction; language: string }) {
  const [rules, setRules] = useState<MonitoringRule[]>([])
  const [alerts, setAlerts] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const [showAddDialog, setShowAddDialog] = useState(false)
  const [newRule, setNewRule] = useState({ name: '', metric: METRIC_OPTIONS[0], threshold: 100, enabled: true })
  const [creating, setCreating] = useState(false)

  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const [rulesData, alertsData] = await Promise.all([
        adminSystemExtApi.getMonitoringRules(),
        adminSystemExtApi.getMonitoringAlerts(),
      ])
      setRules(rulesData)
      setAlerts(alertsData)
    } catch {
      toast.error(t('admin.failed_to_load_monitoring'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => { fetchData() }, [fetchData])

  const handleCreate = useCallback(async () => {
    if (!newRule.name.trim()) return
    setCreating(true)
    try {
      const created = await adminSystemExtApi.createMonitoringRule(newRule)
      toast.success(t('admin.rule_created'))
      setRules(prev => [...prev, created])
      setShowAddDialog(false)
      setNewRule({ name: '', metric: METRIC_OPTIONS[0], threshold: 100, enabled: true })
    } catch {
      toast.error(t('admin.failed_to_create_rule'))
    } finally {
      setCreating(false)
    }
  }, [newRule, t])

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await adminSystemExtApi.deleteMonitoringRule(deleteTarget)
      toast.success(t('admin.rule_deleted'))
      setRules(prev => prev.filter(r => r.id !== deleteTarget))
      setShowDeleteDialog(false)
      setDeleteTarget(null)
    } catch {
      toast.error(t('admin.failed_to_delete_rule'))
    } finally {
      setDeleting(false)
    }
  }, [deleteTarget, t])

  const openDelete = useCallback((id: string) => {
    setDeleteTarget(id)
    setShowDeleteDialog(true)
  }, [])

  if (loading) {
    return <TabLoading t={t} />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('admin.monitoring_desc')}</p>
        <div className="flex items-center gap-2">
          <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
          <button
            type="button"
            onClick={() => setShowAddDialog(true)}
            className="flex items-center gap-2 rounded-xl bg-primary/10 px-4 py-2 text-sm font-bold text-primary hover:bg-primary/20"
          >
            <Plus className="size-4" />
            {t('admin.add_rule')}
          </button>
        </div>
      </div>

      <div>
        <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.monitoring_rules')}</h4>
        {rules.length > 0 ? (
          <div className="glass-strong rounded-2xl p-4 overflow-x-auto">
            <table className="w-full text-sm" aria-label={t('admin.monitoring_rules')}>
              <thead>
                <tr className="border-b border-border/60 text-left text-muted-foreground">
                  <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.name')}</th>
                  <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.metric')}</th>
                  <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.threshold')}</th>
                  <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.enabled')}</th>
                  <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.last_triggered')}</th>
                  <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {rules.map(rule => (
                  <tr key={rule.id} className="group">
                    <td className="py-3 pr-4 text-foreground font-medium glass-text">{rule.name}</td>
                    <td className="py-3 pr-4">
                      <span className="inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary glass-text">
                        {rule.metric}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-foreground glass-text">{rule.threshold}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={cn(
                          'inline-block rounded-full px-2.5 py-0.5 text-xs font-medium glass-text',
                          rule.enabled ? 'bg-green-500/15 text-green-600' : 'bg-gray-500/15 text-gray-600',
                        )}
                      >
                        {rule.enabled ? t('admin.yes') : t('admin.no')}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground text-xs glass-text">
                      {rule.last_triggered ? new Date(rule.last_triggered).toLocaleString(getIntlLocale(language)) : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => openDelete(rule.id)}
                        className="flex items-center gap-1 rounded-lg bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/20 glass-text"
                      >
                        <Trash2 className="size-3" />
                        {t('admin.delete')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <TabEmptyState
            compact
            icon={Radar}
            title={t('admin.no_rules')}
            description=""
          />
        )}
      </div>

      <div>
        <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.recent_alerts')}</h4>
        {alerts.length > 0 ? (
          <div className="glass-strong rounded-2xl p-4 space-y-3">
            {alerts.map((alert, i) => (
              <div key={i} className="flex items-center justify-between border-b border-border/40 pb-3 last:border-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <div className="size-8 rounded-full bg-red-500/10 flex items-center justify-center">
                    <Radar className="size-4 text-red-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground glass-text">
                      {String(alert.name ?? alert.rule_name ?? 'Alert')}
                    </p>
                    <p className="text-xs text-muted-foreground glass-text">
                      {String(alert.message ?? alert.details ?? '')}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap glass-text">
                  {alert.timestamp ? new Date(String(alert.timestamp)).toLocaleString(getIntlLocale(language)) : '—'}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <TabEmptyState
            compact
            icon={Radar}
            title={t('admin.no_alerts')}
            description=""
          />
        )}
      </div>

      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.add_rule')}</DialogTitle>
            <DialogDescription>{t('admin.add_rule_desc')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">{t('admin.name')}</label>
              <Input
                value={newRule.name}
                onChange={e => setNewRule(prev => ({ ...prev, name: e.target.value }))}
                placeholder={t('admin.rule_name_placeholder')}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">{t('admin.metric')}</label>
              <select
                value={newRule.metric}
                onChange={e => setNewRule(prev => ({ ...prev, metric: e.target.value }))}
                className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {METRIC_OPTIONS.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">{t('admin.threshold')}</label>
              <Input
                type="number"
                value={newRule.threshold}
                onChange={e => setNewRule(prev => ({ ...prev, threshold: Number(e.target.value) }))}
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-foreground">{t('admin.enabled')}</label>
              <button
                type="button"
                onClick={() => setNewRule(prev => ({ ...prev, enabled: !prev.enabled }))}
                className={cn(
                  'relative inline-flex h-5 w-9 items-center rounded-full transition-colors',
                  newRule.enabled ? 'bg-primary' : 'bg-muted',
                )}
              >
                <span
                  className={cn(
                    'inline-block size-3.5 rounded-full bg-white transition-transform',
                    newRule.enabled ? 'translate-x-4.5' : 'translate-x-0.5',
                  )}
                />
              </button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)} disabled={creating}>
              {t('common.cancel')}
            </Button>
            <Button onClick={handleCreate} disabled={creating || !newRule.name.trim()}>
              {creating ? t('common.loading') : t('admin.create')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.confirm_delete_rule')}</DialogTitle>
            <DialogDescription>{t('admin.confirm_delete_rule_desc')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)} disabled={deleting}>
              {t('common.cancel')}
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? t('common.loading') : t('admin.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
