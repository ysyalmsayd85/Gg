'use client'

import { UserCheck, UserX, ShieldAlert, Ban, ToggleLeft } from 'lucide-react'
import { useAdmin } from '@/lib/hooks/use-admin'
import { useLanguage } from '@/lib/hooks/use-language'

export function UsersTab({ users, loading, onToggleStatus, onToggleAdmin, t }: {
  users: ReturnType<typeof useAdmin>['users']
  loading: boolean
  onToggleStatus: (id: number) => void
  onToggleAdmin: (id: number) => void
  t: ReturnType<typeof useLanguage>['t']
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="glass-strong rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm" role="table" aria-label={t('admin.users_table_label')}>
          <thead>
            <tr className="border-b border-border/60">
              <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-right font-bold text-foreground">{t('admin.th_name')}</th>
              <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-right font-bold text-foreground">{t('admin.th_email')}</th>
              <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-center font-bold text-foreground">{t('admin.th_active')}</th>
              <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-center font-bold text-foreground">{t('admin.th_admin')}</th>
              <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-center font-bold text-foreground">{t('admin.th_actions')}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-border/40 transition-colors hover:bg-accent/30">
                <td className="px-4 py-3 font-semibold text-foreground">{u.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                <td className="px-4 py-3 text-center">
                  {u.is_active ? (
                    <UserCheck className="mx-auto size-5 text-emerald-500" />
                  ) : (
                    <UserX className="mx-auto size-5 text-destructive" />
                  )}
                </td>
                <td className="px-4 py-3 text-center">
                  {u.is_admin ? (
                    <ShieldAlert className="mx-auto size-5 text-amber-500" />
                  ) : (
                    <Ban className="mx-auto size-5 text-muted-foreground" />
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleStatus(u.id)}
                      aria-label={`${u.is_active ? t('admin.disable') : t('admin.enable')} ${u.name}`}
                      className="rounded-lg bg-accent/50 px-3 py-1.5 text-xs font-bold text-foreground transition-colors hover:bg-accent"
                    >
                      <ToggleLeft className="inline size-3.5" /> {u.is_active ? t('admin.disable') : t('admin.enable')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleAdmin(u.id)}
                      aria-label={`${u.is_admin ? t('admin.remove_admin') : t('admin.promote_admin')} ${u.name}`}
                      className="rounded-lg bg-accent/50 px-3 py-1.5 text-xs font-bold text-foreground transition-colors hover:bg-accent"
                    >
                      {u.is_admin ? t('admin.remove_admin') : t('admin.promote_admin')}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
