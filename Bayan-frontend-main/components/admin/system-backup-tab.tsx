'use client'

import { useState, useEffect, useCallback } from 'react'
import { Database, Download, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemExtApi, type BackupStatus } from '@/lib/api/admin-system-extended'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

export function SystemBackupTab({ t, language }: { t: TFunction; language: string }) {
  const [backup, setBackup] = useState<BackupStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [creating, setCreating] = useState(false)
  const [togglingAuto, setTogglingAuto] = useState(false)

  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [backupName, setBackupName] = useState('')
  const [downloadingName, setDownloadingName] = useState<string | null>(null)
  const [restoreTarget, setRestoreTarget] = useState<string | null>(null)
  const [restoringName, setRestoringName] = useState<string | null>(null)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const data = await adminSystemExtApi.getBackupStatus()
      setBackup(data)
    } catch {
      toast.error(t('admin.failed_to_load_backup'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  const handleConfirmRestore = useCallback(async () => {
    if (!restoreTarget) return
    setRestoringName(restoreTarget)
    try {
      await adminSystemExtApi.restoreBackup(restoreTarget)
      toast.success(t('admin.backup_restored'))
      setRestoreTarget(null)
      fetchData(true)
    } catch {
      toast.error(t('admin.failed_to_restore_backup'))
    } finally {
      setRestoringName(null)
    }
  }, [restoreTarget, fetchData, t])

  useEffect(() => { fetchData() }, [fetchData])

  const handleCreate = useCallback(async () => {
    setCreating(true)
    try {
      await adminSystemExtApi.createBackup(backupName.trim() || undefined)
      toast.success(t('admin.backup_created'))
      setShowCreateDialog(false)
      setBackupName('')
      fetchData(true)
    } catch {
      toast.error(t('admin.failed_to_create_backup'))
    } finally {
      setCreating(false)
    }
  }, [backupName, fetchData, t])

  const handleToggleAuto = useCallback(async () => {
    setTogglingAuto(true)
    try {
      await adminSystemExtApi.toggleAutoBackup()
      toast.success(t('admin.auto_backup_toggled'))
      fetchData(true)
    } catch {
      toast.error(t('admin.failed_to_toggle_auto_backup'))
    } finally {
      setTogglingAuto(false)
    }
  }, [fetchData, t])

  const handleDownload = useCallback(async (name: string) => {
    setDownloadingName(name)
    try {
      const blob = await adminSystemExtApi.downloadBackup(name)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = name
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error(t('common.error'))
    } finally {
      setDownloadingName(null)
    }
  }, [t])

  if (loading) {
    return <TabLoading t={t} />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('admin.backup_desc')}</p>
        <div className="flex items-center gap-2">
          <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
          <button
            type="button"
            onClick={() => setShowCreateDialog(true)}
            className="flex items-center gap-2 rounded-xl bg-primary/10 px-4 py-2 text-sm font-bold text-primary hover:bg-primary/20"
          >
            <Database className="size-4" />
            {t('admin.create_backup')}
          </button>
        </div>
      </div>

      {backup && (
        <>
          <div>
            <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.backup_status')}</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="glass rounded-xl p-4 space-y-1">
                <span className="text-sm font-medium text-foreground glass-text">{t('admin.last_backup')}</span>
                <p className="text-sm text-muted-foreground glass-text">
                  {backup.last_backup ? new Date(backup.last_backup).toLocaleString(getIntlLocale(language)) : t('admin.never')}
                </p>
              </div>
              <div className="glass rounded-xl p-4 space-y-1">
                <span className="text-sm font-medium text-foreground glass-text">{t('admin.backup_size')}</span>
                <p className="text-sm text-muted-foreground glass-text">
                  {backup.backup_size_mb !== null ? `${backup.backup_size_mb.toFixed(1)} MB` : '—'}
                </p>
              </div>
              <div className="glass rounded-xl p-4 space-y-1">
                <span className="text-sm font-medium text-foreground glass-text">{t('admin.backup_location')}</span>
                <p className="text-sm text-muted-foreground glass-text">
                  {backup.backup_location ?? '—'}
                </p>
              </div>
              <div className="glass rounded-xl p-4 space-y-1">
                <span className="text-sm font-medium text-foreground glass-text">{t('admin.auto_backup')}</span>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'inline-block rounded-full px-2.5 py-0.5 text-xs font-medium glass-text',
                      backup.auto_backup_enabled
                        ? 'bg-green-500/15 text-green-600'
                        : 'bg-gray-500/15 text-gray-600',
                    )}
                  >
                    {backup.auto_backup_enabled ? t('admin.enabled') : t('admin.disabled')}
                  </span>
                  {backup.backup_frequency && (
                    <span className="text-xs text-muted-foreground glass-text">({backup.backup_frequency})</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border/60 bg-accent/5 p-4">
            <div>
              <h4 className="font-heading text-sm font-bold text-foreground">{t('admin.toggle_auto_backup')}</h4>
              <p className="text-xs text-muted-foreground">{t('admin.toggle_auto_backup_desc')}</p>
            </div>
            <button
              type="button"
              onClick={handleToggleAuto}
              disabled={togglingAuto}
              className={cn(
                'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors disabled:opacity-50',
                backup.auto_backup_enabled
                  ? 'bg-red-500/10 text-red-600 hover:bg-red-500/20'
                  : 'bg-green-500/10 text-green-600 hover:bg-green-500/20',
              )}
            >
              {togglingAuto ? t('common.loading') : backup.auto_backup_enabled ? t('admin.disable') : t('admin.enable')}
            </button>
          </div>

          {backup.available_backups && backup.available_backups.length > 0 && (
            <div>
              <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.available_backups')}</h4>
              <div className="glass-strong rounded-2xl p-4 overflow-x-auto">
                <table className="w-full text-sm" aria-label={t('admin.backups')}>
                  <thead>
                    <tr className="border-b border-border/60 text-left text-muted-foreground">
                      <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.name')}</th>
                      <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.size')}</th>
                      <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.date')}</th>
                      <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('common.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {backup.available_backups.map((b, i) => {
                      const name = String(b.name ?? b.backup_name ?? '')
                      return (
                        <tr key={i} className="group">
                          <td className="py-3 pr-4 text-foreground font-medium glass-text">
                            {name || '—'}
                          </td>
                          <td className="py-3 pr-4 text-muted-foreground text-xs glass-text">
                            {b.size_mb !== undefined ? `${Number(b.size_mb).toFixed(1)} MB` : '—'}
                          </td>
                          <td className="py-3 pr-4 text-muted-foreground text-xs glass-text">
                            {b.created_at ? new Date(String(b.created_at)).toLocaleString(getIntlLocale(language)) : '—'}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => name && handleDownload(name)}
                                disabled={!name || downloadingName === name}
                                className="flex items-center gap-1 rounded-lg bg-primary/10 px-2 py-1 text-xs font-medium text-primary hover:bg-primary/20 disabled:opacity-50 glass-text"
                              >
                                <Download className={cn('size-3', downloadingName === name && 'animate-bounce')} />
                                {downloadingName === name ? t('common.loading') : t('admin.download')}
                              </button>
                              <button
                                type="button"
                                onClick={() => name && setRestoreTarget(name)}
                                disabled={!name || restoringName === name}
                                className="flex items-center gap-1 rounded-lg bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/20 disabled:cursor-not-allowed disabled:opacity-50 glass-text"
                              >
                                <ShieldAlert className="size-3" />
                                {restoringName === name ? t('common.loading') : t('admin.restore')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between rounded-xl border border-destructive/30 bg-destructive/5 p-4">
            <div className="flex items-center gap-3">
              <ShieldAlert className="size-5 text-destructive" />
              <div>
                <h4 className="font-heading text-sm font-bold text-foreground">{t('admin.restore_backup')}</h4>
                <p className="text-xs text-muted-foreground">{t('admin.restore_backup_desc')}</p>
              </div>
            </div>
            <span className="rounded-xl bg-destructive/10 px-4 py-2 text-sm font-bold text-destructive/70">
              {t('admin.restore')}
            </span>
          </div>
        </>
      )}

      {!backup && (
        <TabEmptyState
          icon={Database}
          title={t('admin.no_backup_data')}
          description={t('admin.no_backup_data_desc')}
        />
      )}

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.create_backup')}</DialogTitle>
            <DialogDescription>{t('admin.create_backup_desc')}</DialogDescription>
          </DialogHeader>
          <div>
            <label className="mb-1 block text-sm font-medium text-foreground">{t('admin.backup_name')}</label>
            <Input
              value={backupName}
              onChange={e => setBackupName(e.target.value)}
              placeholder={t('admin.backup_name_placeholder')}
            />
          </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreateDialog(false)} disabled={creating}>
                {t('common.cancel')}
              </Button>
              <Button onClick={handleCreate} disabled={creating}>
                {creating ? t('common.loading') : t('admin.create_backup')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={restoreTarget !== null} onOpenChange={(o) => !o && setRestoreTarget(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('admin.restore_confirm_title')}</DialogTitle>
              <DialogDescription>
                {t('admin.restore_confirm_desc', { name: restoreTarget ?? '' })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRestoreTarget(null)} disabled={restoringName !== null}>
                {t('common.cancel')}
              </Button>
              <Button variant="destructive" onClick={handleConfirmRestore} disabled={restoringName !== null}>
                {restoringName !== null ? t('common.loading') : t('admin.restore_confirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
    </div>
  )
}
