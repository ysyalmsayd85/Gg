'use client'

import { useCallback, useEffect, useMemo, useState, startTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useAdmin } from '@/lib/hooks/use-admin'
import { useIsAdmin } from '@/lib/hooks/use-is-admin'
import { useLanguage } from '@/lib/hooks/use-language'
import { adminsApi } from '@/lib/api/admins'
import type { Admin } from '@/lib/api/admins'
import { STORAGE_KEYS } from '@/lib/api/constants'
import { ApiError, ErrorCode } from '@/lib/types/api'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { BookMarked, Users, FileText, ShieldAlert, ChevronRight, ScrollText, Fingerprint, Shield, X, Upload, Inbox, Send, Activity, Server, HardDrive, Settings, Wrench, ToggleRight, Wifi, LayoutList, BarChart3, Radar, FileBarChart, Database, UserCog } from 'lucide-react'
import { OverviewTab } from '@/components/admin/tabs/overview-tab'
import { UsersTab } from '@/components/admin/tabs/users-tab'
import { RequestsTab } from '@/components/admin/tabs/requests-tab'
import { AuditTab } from '@/components/admin/tabs/audit-tab'
import { AdminsTab } from '@/components/admin/tabs/admins-tab'
import {
  BulkUploadTab, IngestJobsTab, ContentReportsTab, SubmissionsTab,
  SystemHealthTab, SystemServicesTab, SystemCacheTab, SystemConfigTab,
  SystemMaintenanceTab, SystemControlTab, SystemUsersTab, SystemQueueTab,
  SystemAdminRoomTab, SystemStatsEnhancedTab, SystemMonitoringTab,
  SystemReportsTab, SystemBackupTab, RolesTab,
} from '@/components/admin/dynamic-tabs'

/**
 * Admin container.
 *
 * Authorization posture (T4.3):
 * - `isAdmin` is resolved asynchronously via `useIsAdmin()` (client-side heuristic).
 * - All privileged data prefetches (`fetchStats`, `fetchUsers`, etc.) are gated
 *   behind `isAdmin === true` so non-admin users never trigger `/admin/*` calls.
 * - **Backend must enforce admin authorization independently** — the frontend
 *   gate is cosmetic only and can be bypassed by a determined user.
 * - Defense-in-depth: the page-level server check (`lib/auth/server.ts`) and
 *   the client-side `serverForbidden` flag (set when any /admin/* call returns
 *   403) both hide the console when authorization fails, but neither replaces
 *   server-side enforcement.
 */
export function AdminContainer() {
  const router = useRouter()
  const isAdmin = useIsAdmin()
  const { t, language } = useLanguage()
  const [admins, setAdmins] = useState<Admin[]>([])
  const [adminsLoading, setAdminsLoading] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [addUserId, setAddUserId] = useState('')
  const [addPending, setAddPending] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const {
    stats, users, requests, auditEvents, activeTab, loading, error,
    setActiveTab, fetchUsers, fetchRequests, fetchAuditLog, toggleUserStatus, toggleAdminRole, updateRequestStatus,
  } = useAdmin({ enabled: isAdmin })

  const fetchAdmins = useCallback(() => {
    setAdminsLoading(true)
    setAdmins([])
    adminsApi.list()
      .then(setAdmins)
      .catch(() => setAdmins([]))
      .finally(() => setAdminsLoading(false))
  }, [])

  const [revokeTarget, setRevokeTarget] = useState<Admin | null>(null)
  const [revokePending, setRevokePending] = useState(false)
  const [revokeError, setRevokeError] = useState<string | null>(null)
  // Server-enforced authorization: if any /admin/* call returns 403, hide the
  // console even when the client heuristic believed the user was an admin.
  // (Backend remains the source of truth — this only controls UI visibility.)
  const [serverForbidden, setServerForbidden] = useState(false)

  useEffect(() => {
    const forbidden =
      !!error &&
      typeof error === 'object' &&
      (error as { code?: string }).code === ErrorCode.PERMISSION_DENIED
    if (forbidden) setServerForbidden(true)
  }, [error])

  const currentUserId = useMemo(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEYS.USER)
      if (!raw) return null
      return JSON.parse(raw).id as string
    } catch {
      return null
    }
  }, [])

  const handleRevokeAdmin = useCallback(async () => {
    if (!revokeTarget) return
    setRevokePending(true)
    setRevokeError(null)
    try {
      await adminsApi.remove(revokeTarget.user_id)
      toast.success(t('admin.revoke_success'))
      setRevokeTarget(null)
      fetchAdmins()
    } catch (err) {
      if (err instanceof ApiError) {
        switch (err.code) {
          case ErrorCode.PERMISSION_DENIED:
            setRevokeError(t('admin.revoke_error_forbidden'))
            break
          default:
            setRevokeError(t('admin.revoke_error_generic'))
        }
      } else {
        setRevokeError(t('admin.revoke_error_generic'))
      }
    } finally {
      setRevokePending(false)
    }
  }, [revokeTarget, fetchAdmins, t])

  const handleAddAdmin = useCallback(async () => {
    setAddPending(true)
    setAddError(null)
    try {
      await adminsApi.add({ user_id: addUserId })
      toast.success(t('admin.add_admin_success'))
      setDialogOpen(false)
      setAddUserId('')
      fetchAdmins()
    } catch (err) {
      if (err instanceof ApiError) {
        switch (err.code) {
          case ErrorCode.NOT_FOUND:
            setAddError(t('admin.add_admin_error_user_not_found'))
            break
          case ErrorCode.VERIFICATION_REQUIRED:
            setAddError(t('admin.add_admin_error_unverified'))
            break
          case ErrorCode.CONFLICT:
            setAddError(t('admin.add_admin_error_already_admin'))
            break
          default:
            setAddError(t('admin.add_admin_error_generic'))
        }
      } else {
        setAddError(t('admin.add_admin_error_generic'))
      }
    } finally {
      setAddPending(false)
    }
  }, [addUserId, fetchAdmins, t])

  useEffect(() => {
    if (!isAdmin) return
    if (activeTab === 'users') fetchUsers()
    else if (activeTab === 'requests') fetchRequests()
    else if (activeTab === 'audit') fetchAuditLog()
    else if (activeTab === 'admins') {
      fetchAdmins()
    }
  }, [isAdmin, activeTab, fetchUsers, fetchRequests, fetchAuditLog, fetchAdmins])

  if (!isAdmin || serverForbidden) {
    return (
      <main className="mx-auto flex min-h-screen max-w-5xl items-center justify-center px-4">
        <div className="flex flex-col items-center gap-4 text-center">
          <ShieldAlert className="size-16 text-destructive/60" />
          <h1 className="font-heading text-2xl font-bold text-foreground">{t('admin.not_authorized')}</h1>
          <p className="max-w-sm text-balance text-muted-foreground">
            {t('admin.not_authorized_desc')}
          </p>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110"
          >
            <ChevronRight className="size-4" />
            {t('admin.back_to_home')}
          </button>
        </div>
      </main>
    )
  }

  const tabs = [
    { id: 'overview' as const, label: t('admin.tab_overview'), icon: BookMarked },
    { id: 'users' as const, label: t('admin.tab_users'), icon: Users },
    { id: 'requests' as const, label: t('admin.tab_requests'), icon: FileText },
    { id: 'bulk_upload' as const, label: t('admin.tab_bulk_upload'), icon: Upload },
    { id: 'ingest_jobs' as const, label: t('admin.tab_ingest_jobs'), icon: Inbox },
    { id: 'content_reports' as const, label: t('admin.tab_content_reports'), icon: ShieldAlert },
    { id: 'submissions' as const, label: t('admin.tab_submissions'), icon: Send },
    { id: 'audit' as const, label: t('admin.tab_audit'), icon: ScrollText },
    { id: 'admins' as const, label: t('admin.tab_admins'), icon: Shield },
    { id: 'roles' as const, label: t('admin.tab_roles'), icon: UserCog },
    { id: 'system_health' as const, label: t('admin.tab_system_health'), icon: Activity },
    { id: 'system_services' as const, label: t('admin.tab_system_services'), icon: Server },
    { id: 'system_cache' as const, label: t('admin.tab_system_cache'), icon: HardDrive },
    { id: 'system_config' as const, label: t('admin.tab_system_config'), icon: Settings },
    { id: 'system_maintenance' as const, label: t('admin.tab_system_maintenance'), icon: Wrench },
    { id: 'system_control' as const, label: t('admin.tab_system_control'), icon: ToggleRight },
    { id: 'system_users_online' as const, label: t('admin.tab_system_users_online'), icon: Wifi },
    { id: 'system_queue' as const, label: t('admin.tab_system_queue'), icon: LayoutList },
    { id: 'system_admin_room' as const, label: t('admin.tab_system_admin_room'), icon: Fingerprint },
    { id: 'system_stats_enhanced' as const, label: t('admin.tab_system_stats_enhanced'), icon: BarChart3 },
    { id: 'system_monitoring' as const, label: t('admin.tab_system_monitoring'), icon: Radar },
    { id: 'system_reports' as const, label: t('admin.tab_system_reports'), icon: FileBarChart },
    { id: 'system_backup' as const, label: t('admin.tab_system_backup'), icon: Database },
  ]

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="glass-strong mb-8 rounded-3xl p-8 text-center">
        <h1 className="font-heading text-3xl font-extrabold text-foreground">
          {t('admin.title')}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t('admin.subtitle')}
        </p>
      </header>

      {error && (
        <div className="mb-6 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-center text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Tabs. This is an ARIA tablist, so it carries the full pattern: the strip
          announces itself as a tablist, the active tab is marked selected and is
          the only one in the tab order, and Left/Right/Home/End move between
          tabs. Without those the 23 tabs were a flat run of buttons, which read
          as one long undifferentiated control list and could not be reached with
          arrow keys. */}
      <div
        role="tablist"
        aria-label={t('admin.title')}
        aria-orientation="horizontal"
        className="mb-6 flex gap-2 overflow-x-auto pb-2 scrollbar-thin"
        onKeyDown={(event) => {
          const index = tabs.findIndex((tab) => tab.id === activeTab)
          if (index === -1) return
          const last = tabs.length - 1
          let next: number | null = null
          switch (event.key) {
            case 'ArrowRight':
              next = index === last ? 0 : index + 1
              break
            case 'ArrowLeft':
              next = index === 0 ? last : index - 1
              break
            case 'Home':
              next = 0
              break
            case 'End':
              next = last
              break
          }
          if (next === null) return
          event.preventDefault()
          startTransition(() => setActiveTab(tabs[next].id))
        }}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`admin-tab-${tab.id}`}
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => startTransition(() => setActiveTab(tab.id))}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-primary text-primary-foreground shadow-lg'
                  : 'bg-accent/30 text-foreground hover:bg-accent/60'
              }`}
            >
              <Icon className="size-4" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {activeTab === 'overview' && stats && <OverviewTab stats={stats} t={t} language={language} />}
      {activeTab === 'users' && (
        <UsersTab
          users={users}
          loading={loading}
          onToggleStatus={toggleUserStatus}
          onToggleAdmin={toggleAdminRole}
          t={t}
        />
      )}
      {activeTab === 'requests' && (
        <RequestsTab
          requests={requests}
          loading={loading}
          onUpdateStatus={updateRequestStatus}
          t={t}
        />
      )}
      {activeTab === 'bulk_upload' && <BulkUploadTab />}
      {activeTab === 'ingest_jobs' && <IngestJobsTab t={t} />}
      {activeTab === 'content_reports' && <ContentReportsTab />}
      {activeTab === 'submissions' && <SubmissionsTab />}
      {activeTab === 'audit' && (
        <AuditTab
          events={auditEvents}
          loading={loading}
          t={t}
          language={language}
        />
      )}
      {activeTab === 'admins' && (
        <AdminsTab
          admins={admins}
          loading={adminsLoading}
          t={t}
          currentUserId={currentUserId}
          onAddClick={() => {
            setAddUserId('')
            setAddError(null)
            setDialogOpen(true)
          }}
          onRevoke={(admin) => {
            setRevokeTarget(admin)
            setRevokeError(null)
          }}
        />
      )}
      {activeTab === 'system_health' && <SystemHealthTab t={t} language={language} />}
      {activeTab === 'system_services' && <SystemServicesTab t={t} />}
      {activeTab === 'system_cache' && <SystemCacheTab t={t} language={language} />}
      {activeTab === 'system_config' && <SystemConfigTab t={t} />}
      {activeTab === 'system_maintenance' && <SystemMaintenanceTab t={t} language={language} />}
      {activeTab === 'system_control' && <SystemControlTab t={t} />}
      {activeTab === 'system_users_online' && <SystemUsersTab t={t} language={language} />}
      {activeTab === 'system_queue' && <SystemQueueTab t={t} language={language} />}
      {activeTab === 'system_admin_room' && <SystemAdminRoomTab t={t} language={language} />}
      {activeTab === 'system_stats_enhanced' && <SystemStatsEnhancedTab t={t} language={language} />}
      {activeTab === 'system_monitoring' && <SystemMonitoringTab t={t} language={language} />}
      {activeTab === 'system_reports' && <SystemReportsTab t={t} language={language} />}
      {activeTab === 'system_backup' && <SystemBackupTab t={t} language={language} />}
      {activeTab === 'roles' && <RolesTab t={t} />}

      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) { setAddError(null); setAddUserId('') } }}>
        <DialogContent className="sm:max-w-md" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{t('admin.add_admin_modal_title')}</DialogTitle>
            <button
              type="button"
              onClick={() => setDialogOpen(false)}
              className="absolute top-3 left-3 rounded-full p-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </DialogHeader>

          <div className="space-y-3">
            <Input
              placeholder={t('admin.add_admin_id_placeholder')}
              value={addUserId}
              onChange={(e) => setAddUserId(e.target.value)}
              disabled={addPending}
              autoFocus
            />
            {addError && (
              <p className="text-sm text-destructive">{addError}</p>
            )}
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setDialogOpen(false)}
              className="rounded-xl bg-accent/50 px-4 py-2 text-sm font-bold text-foreground transition-colors hover:bg-accent"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={handleAddAdmin}
              disabled={addPending || !addUserId.trim()}
              className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50"
            >
              {addPending ? (
                <>
                  <div className="size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                  {t('admin.add_admin_pending')}
                </>
              ) : (
                t('admin.add_admin_submit')
              )}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={revokeTarget !== null} onOpenChange={(open) => { if (!open) { setRevokeTarget(null); setRevokeError(null) } }}>
        <DialogContent className="sm:max-w-md" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{t('admin.revoke_confirm_title')}</DialogTitle>
            <button
              type="button"
              onClick={() => { setRevokeTarget(null); setRevokeError(null) }}
              className="absolute top-3 left-3 rounded-full p-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </DialogHeader>

          <p className="text-sm text-muted-foreground">
            {t('admin.revoke_confirm_desc', { name: revokeTarget?.name || '' })}
          </p>

          {revokeError && (
            <p className="text-sm text-destructive">{revokeError}</p>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={() => { setRevokeTarget(null); setRevokeError(null) }}
              className="rounded-xl bg-accent/50 px-4 py-2 text-sm font-bold text-foreground transition-colors hover:bg-accent"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={handleRevokeAdmin}
              disabled={revokePending}
              className="flex items-center gap-2 rounded-xl bg-destructive px-4 py-2 text-sm font-bold text-destructive-foreground transition-colors hover:brightness-110 disabled:opacity-50"
            >
              {revokePending ? (
                <>
                  <div className="size-4 animate-spin rounded-full border-2 border-destructive-foreground border-t-transparent" />
                  {t('admin.revoke_pending')}
                </>
              ) : (
                t('admin.revoke_confirm')
              )}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}
