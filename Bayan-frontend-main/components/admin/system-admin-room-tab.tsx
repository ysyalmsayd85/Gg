'use client'

import { useState, useEffect, useCallback } from 'react'
import { Shield, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemExtApi, type AdminPermission, type AdminChange } from '@/lib/api/admin-system-extended'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

const ROLE_OPTIONS = ['super_admin', 'admin', 'moderator', 'uploader', 'user']

export function SystemAdminRoomTab({ t, language }: { t: TFunction; language: string }) {
  const [admins, setAdmins] = useState<AdminPermission[]>([])
  const [auditLog, setAuditLog] = useState<AdminChange[]>([])
  const [auditTotal, setAuditTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const [showAssignDialog, setShowAssignDialog] = useState(false)
  const [assignUserId, setAssignUserId] = useState('')
  const [assignRole, setAssignRole] = useState(ROLE_OPTIONS[0])
  const [assigning, setAssigning] = useState(false)

  const [showRevokeDialog, setShowRevokeDialog] = useState(false)
  const [revokeUserId, setRevokeUserId] = useState('')
  const [revokeRoleSlug, setRevokeRoleSlug] = useState('')
  const [revoking, setRevoking] = useState(false)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const [perms, audit] = await Promise.all([
        adminSystemExtApi.getAdminPermissions(),
        adminSystemExtApi.getAdminAudit(),
      ])
      setAdmins(perms)
      setAuditLog(audit.changes)
      setAuditTotal(audit.total)
    } catch {
      toast.error(t('admin.failed_to_load_admin_room'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => { fetchData() }, [fetchData])

  const handleAssign = useCallback(async () => {
    if (!assignUserId.trim()) return
    setAssigning(true)
    try {
      await adminSystemExtApi.assignRole(assignUserId.trim(), assignRole)
      toast.success(t('admin.role_assigned'))
      setShowAssignDialog(false)
      setAssignUserId('')
      setAssignRole(ROLE_OPTIONS[0])
      fetchData(true)
    } catch {
      toast.error(t('admin.failed_to_assign_role'))
    } finally {
      setAssigning(false)
    }
  }, [assignUserId, assignRole, fetchData, t])

  const handleRevoke = useCallback(async () => {
    setRevoking(true)
    try {
      await adminSystemExtApi.revokeRole(revokeUserId, revokeRoleSlug)
      toast.success(t('admin.role_revoked'))
      setShowRevokeDialog(false)
      setRevokeUserId('')
      setRevokeRoleSlug('')
      fetchData(true)
    } catch {
      toast.error(t('admin.failed_to_revoke_role'))
    } finally {
      setRevoking(false)
    }
  }, [revokeUserId, revokeRoleSlug, fetchData, t])

  const openRevoke = useCallback((userId: string, roleSlug: string) => {
    setRevokeUserId(userId)
    setRevokeRoleSlug(roleSlug)
    setShowRevokeDialog(true)
  }, [])

  if (loading) {
    return <TabLoading t={t} />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('admin.admin_room_desc')}</p>
        <div className="flex items-center gap-2">
          <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
          <button
            type="button"
            onClick={() => setShowAssignDialog(true)}
            className="flex items-center gap-2 rounded-xl bg-primary/10 px-4 py-2 text-sm font-bold text-primary hover:bg-primary/20"
          >
            <Plus className="size-4" />
            {t('admin.assign_role')}
          </button>
        </div>
      </div>

      {admins.length > 0 ? (
        <div className="glass-strong rounded-2xl p-4 overflow-x-auto">
          <table className="w-full text-sm" aria-label={t('admin.admins')}>
            <thead>
              <tr className="border-b border-border/60 text-left text-muted-foreground">
                  <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.name')}</th>
                <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.email')}</th>
                <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.roles')}</th>
                <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.permissions')}</th>
                <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {admins.map(admin => (
                <tr key={admin.user_id} className="group">
                  <td className="py-3 pr-4 text-foreground font-medium glass-text">{admin.name}</td>
                  <td className="py-3 pr-4 text-foreground glass-text">{admin.email}</td>
                  <td className="py-3 pr-4">
                    <div className="flex flex-wrap gap-1">
                      {admin.roles.map((role, i) => (
                        <span
                          key={i}
                          className="inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary glass-text"
                        >
                          {String(role.name ?? role.slug ?? '—')}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-xs text-muted-foreground glass-text">
                    {admin.permissions.join(', ') || '—'}
                  </td>
                  <td className="py-3 pr-4">
                    {admin.roles.length > 0 && (
                      <button
                        type="button"
                        onClick={() => openRevoke(admin.user_id, String(admin.roles[0].slug ?? admin.roles[0].name ?? ''))}
                        className="flex items-center gap-1 rounded-lg bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive hover:bg-destructive/20 glass-text"
                      >
                        <Trash2 className="size-3" />
                        {t('admin.revoke')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <TabEmptyState
          icon={Shield}
          title={t('admin.no_admins')}
          description={t('admin.no_admins_desc')}
        />
      )}

      {auditLog.length > 0 && (
        <div>
          <h4 className="mb-3 font-heading text-sm font-bold text-foreground">
            {t('admin.change_log')} ({auditTotal})
          </h4>
          <div className="glass-strong rounded-2xl p-4 space-y-3">
            {auditLog.map((change, i) => (
              <div key={i} className="flex items-center justify-between border-b border-border/40 pb-3 last:border-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <Shield className="size-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-foreground glass-text">
                      <span className="font-medium">{change.actor}</span>
                      {' '}{change.action}{' '}
                      <span className="font-medium">{change.target}</span>
                    </p>
                    {change.details && (
                      <p className="text-xs text-muted-foreground mt-0.5 glass-text">
                        {JSON.stringify(change.details)}
                      </p>
                    )}
                  </div>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap glass-text">
                  {new Date(change.timestamp).toLocaleString(getIntlLocale(language))}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.assign_role')}</DialogTitle>
            <DialogDescription>{t('admin.assign_role_desc')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">{t('admin.user_id')}</label>
              <Input
                value={assignUserId}
                onChange={e => setAssignUserId(e.target.value)}
                placeholder={t('admin.user_id_placeholder')}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground">{t('admin.role')}</label>
              <select
                value={assignRole}
                onChange={e => setAssignRole(e.target.value)}
                className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {ROLE_OPTIONS.map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssignDialog(false)} disabled={assigning}>
              {t('common.cancel')}
            </Button>
            <Button onClick={handleAssign} disabled={assigning || !assignUserId.trim()}>
              {assigning ? t('common.loading') : t('admin.assign_role')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showRevokeDialog} onOpenChange={setShowRevokeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.confirm_revoke')}</DialogTitle>
            <DialogDescription>{t('admin.confirm_revoke_desc')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRevokeDialog(false)} disabled={revoking}>
              {t('common.cancel')}
            </Button>
            <Button variant="destructive" onClick={handleRevoke} disabled={revoking}>
              {revoking ? t('common.loading') : t('admin.revoke')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
