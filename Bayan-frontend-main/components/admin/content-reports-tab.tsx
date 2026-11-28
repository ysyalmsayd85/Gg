'use client'

import { useState, useEffect, useCallback } from 'react'
import { CheckCircle2, XCircle, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '@/lib/api/admin'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'

type Report = {
  id: string
  book_id: number | null
  reporter_id: string | null
  reason: string
  description: string
  status: string
  resolved_by: string | null
  resolution_note: string
  created_at: string | null
  resolved_at: string | null
  target_type: string
  target_id: string | null
}

const STATUS_COLORS: Record<string, string> = {
  open: 'bg-yellow-500/15 text-yellow-600',
  resolved: 'bg-green-500/15 text-green-600',
  dismissed: 'bg-gray-500/15 text-gray-600',
}

export function ContentReportsTab() {
  const { t, language } = useLanguage()
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)
  const [resolvingId, setResolvingId] = useState<string | null>(null)
  const [resolveNotes, setResolveNotes] = useState<Record<string, string>>({})

  const fetchReports = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminApi.getContentReports()
      setReports(res.data.reports)
    } catch {
      toast.error(t('admin.failed_to_load_reports'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchReports() }, [fetchReports])

  const handleResolve = useCallback(async (reportId: string, action: 'resolved' | 'dismissed') => {
    const note = resolveNotes[reportId] || ''
    try {
      await adminApi.resolveContentReport(reportId, { action, note })
      setResolvingId(null)
      setResolveNotes((prev) => { const next = { ...prev }; delete next[reportId]; return next })
      fetchReports()
    } catch {
      toast.error(t('admin.failed_to_resolve_report'))
    }
  }, [resolveNotes, fetchReports, t])

  return (
    <div className="space-y-4">
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{t('admin.no_reports')}</p>
      ) : (
        <div className="space-y-2">
          {reports.map((report) => (
            <div key={report.id} className="glass rounded-xl p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium glass-text ${STATUS_COLORS[report.status] ?? 'bg-muted text-muted-foreground'}`}>
                      {report.status}
                    </span>
                    <span className="text-xs text-muted-foreground glass-text">
                      {report.target_type === 'review' ? 'Review' : 'Book'}
                    </span>
                    {report.book_id && (
                      <a
                        href={`/book/${report.book_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                      >
                        #{report.book_id} <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-foreground glass-text">{report.reason}</p>
                  {report.description && (
                    <p className="mt-0.5 text-xs text-muted-foreground glass-text">{report.description}</p>
                  )}
                  {report.resolution_note && (
                    <p className="mt-1 text-xs text-secondary">{report.resolution_note}</p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground glass-text">
                    {report.created_at ? new Date(report.created_at).toLocaleString(getIntlLocale(language)) : ''}
                    {report.reporter_id && <span> · Reporter: {report.reporter_id}</span>}
                  </p>
                </div>

                {report.status === 'open' && (
                  <div className="flex shrink-0 items-center gap-1">
                    {resolvingId === report.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          value={resolveNotes[report.id] || ''}
                          onChange={(e) => setResolveNotes((prev) => ({ ...prev, [report.id]: e.target.value }))}
                          placeholder={t('admin.resolution_note')}
                          className="w-40 rounded-lg bg-accent/30 px-2 py-1 text-xs text-foreground"
                        />
                        <button
                          type="button"
                          onClick={() => handleResolve(report.id, 'resolved')}
                          className="rounded-lg bg-secondary/20 p-1.5 hover:bg-secondary/30"
                          aria-label="Resolve"
                        >
                          <CheckCircle2 className="size-4 text-secondary" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolve(report.id, 'dismissed')}
                          className="rounded-lg bg-muted p-1.5 hover:bg-muted/80"
                          aria-label="Dismiss"
                        >
                          <XCircle className="size-4 text-muted-foreground" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => { setResolvingId(null); setResolveNotes((prev) => { const next = { ...prev }; delete next[report.id]; return next }) }}
                          className="text-xs text-muted-foreground hover:text-foreground glass-text"
                        >
                          {t('common.cancel')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setResolvingId(report.id)}
                        className="rounded-xl bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 glass-text"
                      >
                        {t('admin.resolve')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
