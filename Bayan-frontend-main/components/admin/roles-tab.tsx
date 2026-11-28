'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Shield, ShieldCheck, KeyRound, UserCog, Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { rbacApi, type RbacRole } from '@/lib/api/rbac'
import { adminApi, type AdminUser } from '@/lib/api/admin'
import { adminSystemExtApi, type AdminPermission } from '@/lib/api/admin-system-extended'
import { useLanguage } from '@/lib/hooks/use-language'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

type TFunction = ReturnType<typeof useLanguage>['t']

interface Props {
  t: TFunction
}

// Stage 5.2: RBAC management UI backed by the /roles router.
// - Role list (GET /roles)
// - User → role assignment table (POST /roles/assign, POST /roles/revoke)
// - Permission matrix for the current admin (GET /roles/permissions)
//
// D1: assignment rows are read back from the server on every load and after
// every mutation (GET /admin/system/admin-room/permissions) instead of being
// mirrored from session-local state, and the per-row "+" button opens an
// explicit role picker — it never silently grants the first role in the
// catalogue, which is `super_admin`.
export function RolesTab({ t }: Props) {
  const [roles, setRoles] = useState<RbacRole[]>([])
  const [users, setUsers] = useState<AdminUser[]>([])
  const [permissions, setPermissions] = useState<string[]>([])
  // Server-backed role assignments: user id → set of role slugs, as reported
  // by the admin-room permissions endpoint. Read on load and re-read after
  // every assign/revoke so the table can never drift from persisted state.
  const [assignments, setAssignments] = useState<Record<string, string[]>>({})
  const [assignmentsLoaded, setAssignmentsLoaded] = useState(false)
  const [selectedUser, setSelectedUser] = useState<string>('')
  const [selectedRole, setSelectedRole] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [assignError, setAssignError] = useState<string | null>(null)
  // Per-row "+" picker state.
  const [pickerUser, setPickerUser] = useState<AdminUser | null>(null)
  const [pickerRole, setPickerRole] = useState<string>('')

  const load = useCallback(async () => {
    try {
      const [roleList, userList, permList] = await Promise.all([
        rbacApi.listRoles().catch(() => [] as RbacRole[]),
        adminApi.getUsers(1, 100).then((r) => r.users).catch(() => [] as AdminUser[]),
        rbacApi.listMyPermissions().catch(() => [] as string[]),
      ])
      setRoles(roleList)
      setUsers(userList)
      setPermissions(permList)
      // D1: the assignment table is only rendered from a successful server read.
      // A failure here must be visible — a silently empty table would look like
      // "this user holds no roles" and invite a duplicate grant.
      setAssignments(mirror(await adminSystemExtApi.getAdminPermissions()))
      setAssignmentsLoaded(true)
      setAssignError(null)
    } catch {
      setAssignmentsLoaded(false)
      setAssignError(t('admin.roles_load_error'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const roleOptions = useMemo(() => {
    const assignable = roles.length > 0 ? roles : allRoles
    return assignable
  }, [roles])

  /**
   * D1 read-back after a mutation. Returns false when the server could not be
   * consulted; the caller must then refuse to claim success, because a grant
   * that was never confirmed is worse than an honest "could not verify".
   */
  const refreshAssignments = useCallback(async (): Promise<boolean> => {
    try {
      setAssignments(mirror(await adminSystemExtApi.getAdminPermissions()))
      setAssignmentsLoaded(true)
      setAssignError(null)
      return true
    } catch {
      setAssignmentsLoaded(false)
      setAssignError(t('admin.roles_load_error'))
      return false
    }
  }, [t])

  /** Assign or revoke, then prove the result with a fresh server read. */
  const toggleAssignment = async (user: AdminUser, role: RbacRole, assign: boolean) => {
    const userId = String(user.id)
    setPending(true)
    try {
      if (assign) {
        await rbacApi.assignRole(userId, role.id)
      } else {
        await rbacApi.revokeRole(userId, role.id)
      }
      // D1: read the result back from the server instead of trusting local state.
      if (await refreshAssignments()) {
        toast.success(assign ? t('admin.roles_assign_success') : t('admin.roles_revoke_success'))
      } else {
        toast.error(t('admin.roles_load_error'))
      }
    } catch {
      toast.error(assign ? t('admin.roles_assign_error') : t('admin.roles_revoke_error'))
    } finally {
      setPending(false)
    }
  }

  const userRoles = (user: AdminUser): RbacRole[] => {
    const slugs = assignments[String(user.id)] ?? []
    if (slugs.length === 0) return []
    return roleOptions.filter((r) => slugs.includes(r.slug))
  }

  const selectedUserId = selectedUser ? Number(selectedUser) : null
  const quickTarget = users.find((u) => u.id === selectedUserId) ?? null

  // D1: opening the per-row picker must not pre-select a role. The admin picks.
  const openPicker = (user: AdminUser) => {
    setPickerUser(user)
    setPickerRole('')
  }

  const confirmPicker = async () => {
    if (!pickerUser || !pickerRole) return
    const role = roleOptions.find((r) => r.id === Number(pickerRole))
    if (!role) return
    setPending(true)
    try {
      await rbacApi.assignRole(String(pickerUser.id), role.id)
      if (await refreshAssignments()) {
        toast.success(t('admin.roles_assign_success'))
        setPickerUser(null)
        setPickerRole('')
      } else {
        toast.error(t('admin.roles_load_error'))
      }
    } catch {
      toast.error(t('admin.roles_assign_error'))
    } finally {
      setPending(false)
    }
  }

  /** Roles this user does not hold yet — the picker's candidate list. */
  const assignableFor = (user: AdminUser): RbacRole[] =>
    roleOptions.filter((r) => !userRoles(user).some((assigned) => assigned.id === r.id))

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Role list */}
        <section className="lg:col-span-1">
          <h3 className="mb-3 flex items-center gap-2 font-heading text-sm font-bold text-foreground">
            <ShieldCheck className="size-4 text-primary" />
            {t('admin.roles_title')}
          </h3>
          {roleOptions.length > 0 ? (
            <ul className="space-y-2">
              {roleOptions.map((role) => (
                <li
                  key={role.id}
                  className="glass-strong flex items-start gap-3 rounded-2xl p-3"
                >
                  <span className="mt-0.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                    {role.slug}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{role.name}</p>
                    {role.description ? (
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {role.description}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t('admin.roles_empty')}</p>
          )}
        </section>

        {/* User → role assignment table */}
        <section className="lg:col-span-2">
          <h3 className="mb-3 flex items-center gap-2 font-heading text-sm font-bold text-foreground">
            <UserCog className="size-4 text-primary" />
            {t('admin.roles_assignment_title')}
          </h3>

          {/* Quick assign row */}
          <div className="glass-strong mb-4 flex flex-wrap items-center gap-2 rounded-2xl p-3">
            <span className="text-xs font-semibold text-foreground">{t('admin.roles_quick_assign')}</span>
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              aria-label={t('admin.roles_select_user')}
              className="h-8 min-w-40 flex-1 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">{t('admin.roles_choose_user')}</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                aria-label={t('admin.roles_select_role')}
                className="h-8 w-40 rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">{t('admin.roles_choose_role')}</option>
                {roleOptions.map((r) => (
                  <option key={r.id} value={r.id}>{r.slug}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const role = roleOptions.find((r) => r.id === Number(selectedRole))
                  if (quickTarget && role) {
                    void toggleAssignment(quickTarget, role, true)
                    setSelectedUser('')
                    setSelectedRole('')
                  }
                }}
                disabled={pending || !assignmentsLoaded || !quickTarget || !selectedRole}
                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50"
              >
                {pending ? <Loader2 className="size-3.5 animate-spin" /> : t('admin.roles_assign')}
              </button>
            </div>
          </div>

          {assignError && (
            <p role="alert" className="mb-4 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              {assignError}
            </p>
          )}

          <div className="glass-strong overflow-x-auto rounded-2xl">
            <table className="w-full text-sm" aria-label={t('admin.roles_table_label')}>
              <thead>
                <tr className="border-b border-border/60 text-right">
                  <th scope="col" className="px-4 py-3 font-bold text-foreground">{t('admin.th_name')}</th>
                  <th scope="col" className="px-4 py-3 font-bold text-foreground">{t('admin.th_email')}</th>
                  <th scope="col" className="px-4 py-3 font-bold text-foreground">{t('admin.roles_th_roles')}</th>
                  <th scope="col" className="px-4 py-3 font-bold text-foreground">{t('admin.th_actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {users.map((user) => {
                  const assigned = userRoles(user)
                  return (
                    <tr key={user.id} className="transition-colors hover:bg-accent/30">
                      <td className="px-4 py-3 font-semibold text-foreground">{user.name}</td>
                      <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {assigned.length > 0 ? (
                            assigned.map((r) => (
                              <span
                                key={r.id}
                                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary"
                              >
                                {r.slug}
                                <button
                                  type="button"
                                  onClick={() => void toggleAssignment(user, r, false)}
                                  disabled={pending || !assignmentsLoaded}
                                  aria-label={t('admin.roles_revoke_named', { name: user.name, role: r.slug })}
                                  className="text-primary/70 transition-colors hover:text-destructive"
                                >
                                  ×
                                </button>
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-muted-foreground">{t('admin.roles_no_roles')}</span>
                          )}
                          <button
                            type="button"
                            onClick={() => openPicker(user)}
                            disabled={pending || !assignmentsLoaded || roleOptions.length === 0 || assignableFor(user).length === 0}
                            aria-label={t('admin.roles_add_named', { name: user.name })}
                            className="flex items-center gap-1 rounded-full border border-dashed border-border px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-50"
                          >
                            <Plus className="size-3" aria-hidden="true" />
                            {t('admin.roles_add')}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-muted-foreground">
                          {user.is_admin ? t('admin.roles_bit_admin') : ''}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Permission matrix */}
      <section>
        <h3 className="mb-3 flex items-center gap-2 font-heading text-sm font-bold text-foreground">
          <KeyRound className="size-4 text-primary" />
          {t('admin.roles_permissions_title')}
        </h3>
        <div className="glass-strong rounded-2xl p-4">
          {permissions.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {permissions.map((perm) => (
                <span
                  key={perm}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent/40 px-3 py-1 text-xs font-medium text-foreground"
                >
                  <Shield className="size-3 text-primary" />
                  {perm}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t('admin.roles_permissions_empty')}</p>
          )}
        </div>
      </section>

      {/* D1: explicit role picker — the role is always chosen by the admin. */}
      <Dialog open={pickerUser !== null} onOpenChange={(open) => { if (!open) { setPickerUser(null); setPickerRole('') } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.roles_picker_title')}</DialogTitle>
            <DialogDescription>
              {t('admin.roles_picker_desc', { name: pickerUser?.name ?? '' })}
            </DialogDescription>
          </DialogHeader>
          <div>
            <label htmlFor="roles-picker-role" className="mb-1 block text-sm font-medium text-foreground">
              {t('admin.roles_select_role')}
            </label>
            <select
              id="roles-picker-role"
              value={pickerRole}
              onChange={(e) => setPickerRole(e.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">{t('admin.roles_choose_role')}</option>
              {(pickerUser ? assignableFor(pickerUser) : roleOptions).map((r) => (
                <option key={r.id} value={r.id}>{r.slug}</option>
              ))}
            </select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setPickerUser(null); setPickerRole('') }} disabled={pending}>
              {t('common.cancel')}
            </Button>
            <Button onClick={confirmPicker} disabled={pending || !assignmentsLoaded || !pickerRole}>
              {pending ? t('common.loading') : t('admin.roles_assign')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** user id → role slugs, exactly as the server reported them. */
function mirror(rows: AdminPermission[]): Record<string, string[]> {
  const byUser: Record<string, string[]> = {}
  for (const row of rows) {
    byUser[String(row.user_id)] = row.roles.map((role) => role.slug)
  }
  return byUser
}

// Fallback role catalogue if the /roles endpoint is unreachable so the UI still
// renders a useful matrix. Mirror of the seeded RBAC roles.
const allRoles: RbacRole[] = [
  { id: 1, name: 'Super Admin', slug: 'super_admin', description: 'Full system access' },
  { id: 2, name: 'Admin', slug: 'admin', description: 'Administrative access' },
  { id: 3, name: 'Moderator', slug: 'moderator', description: 'Content moderation' },
  { id: 4, name: 'Uploader', slug: 'uploader', description: 'Upload & ingest books' },
  { id: 5, name: 'User', slug: 'user', description: 'Regular reader' },
]