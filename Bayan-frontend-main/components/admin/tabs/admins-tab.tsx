'use client'

import { Plus, Shield } from 'lucide-react'
import type { Admin } from '@/lib/api/admins'
import { useLanguage } from '@/lib/hooks/use-language'

export function AdminsTab({ admins, loading, t, onAddClick, onRevoke, currentUserId }: {
  admins: Admin[]
  loading: boolean
  t: ReturnType<typeof useLanguage>['t']
  onAddClick: () => void
  onRevoke: (admin: Admin) => void
  currentUserId: string | null
}) {
  return (
    <>
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={onAddClick}
          className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110"
        >
          <Plus className="size-4" />
          {t('admin.add_admin_button')}
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : admins.length === 0 ? (
        <div className="glass-strong flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
          <Shield className="mb-4 size-12 text-muted-foreground/40" />
          <h3 className="font-heading text-lg font-bold text-foreground">{t('admin.admins_empty_title')}</h3>
          <p className="mt-1.5 max-w-xs text-sm text-muted-foreground">
            {t('admin.admins_empty_desc')}
          </p>
        </div>
      ) : (
        <div className="glass-strong rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm" role="table" aria-label={t('admin.admins_table_label')}>
              <thead>
                <tr className="border-b border-border/60">
                  <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-right font-bold text-foreground">{t('admin.th_name')}</th>
                  <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-right font-bold text-foreground">{t('admin.th_email')}</th>
                  <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-center font-bold text-foreground">{t('admin.th_admin')}</th>
                  <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-center font-bold text-foreground">{t('admin.th_actions')}</th>
                </tr>
              </thead>
              <tbody>
                {admins.map((a) => (
                  <tr key={a.user_id} className="border-b border-border/40 transition-colors hover:bg-accent/30">
                    <td className="px-4 py-3 font-semibold text-foreground">{a.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">{a.email}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-800">
                        <Shield className="size-3" />
                        {t('admin.role_super_admin')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {String(a.user_id) !== currentUserId && (
                        <button
                          type="button"
                          onClick={() => onRevoke(a)}
                          aria-label={`${t('admin.revoke_admin')} ${a.name}`}
                          className="rounded-lg bg-destructive/10 px-3 py-1.5 text-xs font-bold text-destructive transition-colors hover:bg-destructive/20"
                        >
                          {t('admin.revoke_admin')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}
