'use client'

import { useAdmin } from '@/lib/hooks/use-admin'
import { useLanguage } from '@/lib/hooks/use-language'

const statusColors: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  processing: 'bg-blue-100 text-blue-800',
  completed: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-destructive/10 text-destructive',
}

export function RequestsTab({ requests, loading, onUpdateStatus, t }: {
  requests: ReturnType<typeof useAdmin>['requests']
  loading: boolean
  onUpdateStatus: (id: string, status: string) => void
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
        <table className="w-full text-sm" role="table" aria-label={t('admin.requests_table_label')}>
          <thead>
            <tr className="border-b border-border/60">
              <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-right font-bold text-foreground">{t('admin.th_book')}</th>
              <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-right font-bold text-foreground">{t('admin.th_author')}</th>
              <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-right font-bold text-foreground">{t('admin.th_user')}</th>
              <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-center font-bold text-foreground">{t('admin.th_status')}</th>
              <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-center font-bold text-foreground">{t('admin.th_actions')}</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id} className="border-b border-border/40 transition-colors hover:bg-accent/30">
                <td className="px-4 py-3 font-semibold text-foreground">{r.title}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.author || '-'}</td>
                <td className="px-4 py-3 text-muted-foreground">{r.user_name}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`inline-block rounded-full px-3 py-0.5 text-xs font-bold ${statusColors[r.status] || 'bg-accent text-foreground'}`}>
                    {r.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-center gap-2">
                    {r.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(r.id, 'processing')}
                          aria-label={`${t('admin.start_processing')} — ${r.title}`}
                          className="rounded-lg bg-blue-500/10 px-3 py-1.5 text-xs font-bold text-blue-600 transition-colors hover:bg-blue-500/20"
                        >
                          {t('admin.start_processing')}
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(r.id, 'cancelled')}
                          aria-label={`${t('admin.cancel_request')} — ${r.title}`}
                          className="rounded-lg bg-destructive/10 px-3 py-1.5 text-xs font-bold text-destructive transition-colors hover:bg-destructive/20"
                        >
                          {t('admin.cancel_request')}
                        </button>
                      </>
                    )}
                    {r.status === 'processing' && (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(r.id, 'completed')}
                        aria-label={`${t('admin.complete_request')} — ${r.title}`}
                        className="rounded-lg bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-600 transition-colors hover:bg-emerald-500/20"
                      >
                        {t('admin.complete_request')}
                      </button>
                    )}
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
