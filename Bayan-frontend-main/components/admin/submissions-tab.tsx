'use client'

import { useState, useEffect, useCallback } from 'react'
import { CheckCircle2, XCircle, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '@/lib/api/admin'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'

type Submission = {
  id: string
  title: string
  author: string
  description: string
  tags: string
  category_id: number | null
  file_url: string
  file_size_mb: number
  license_type: string
  license_url: string | null
  status: string
  review_note: string
  book_id: number | null
  created_at: string | null
  reviewed_at: string | null
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500/15 text-yellow-600',
  approved: 'bg-green-500/15 text-green-600',
  rejected: 'bg-red-500/15 text-red-600',
}

export function SubmissionsTab() {
  const { t, language } = useLanguage()
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [loading, setLoading] = useState(true)
  const [reviewingId, setReviewingId] = useState<string | null>(null)
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({})

  const fetchSubmissions = useCallback(async () => {
    setLoading(true)
    try {
      const res = await adminApi.getSubmissions()
      setSubmissions(res.data.submissions)
    } catch {
      toast.error(t('admin.failed_to_load_submissions'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchSubmissions() }, [fetchSubmissions])

  const handleReview = useCallback(async (submissionId: string, action: 'approved' | 'rejected') => {
    const note = reviewNotes[submissionId] || ''
    try {
      await adminApi.reviewSubmission(submissionId, { action, note })
      setReviewingId(null)
      setReviewNotes((prev) => { const next = { ...prev }; delete next[submissionId]; return next })
      fetchSubmissions()
    } catch {
      toast.error(t('admin.failed_to_review_submission'))
    }
  }, [reviewNotes, fetchSubmissions, t])

  return (
    <div className="space-y-4">
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : submissions.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{t('admin.no_submissions')}</p>
      ) : (
        <div className="space-y-2">
          {submissions.map((sub) => (
            <div key={sub.id} className="glass rounded-xl p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium glass-text ${STATUS_COLORS[sub.status] ?? 'bg-muted text-muted-foreground'}`}>
                      {sub.status}
                    </span>
                    <span className="text-xs text-muted-foreground glass-text">{sub.license_type}</span>
                    {sub.book_id && (
                      <a
                        href={`/book/${sub.book_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                      >
                        #{sub.book_id} <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-foreground glass-text-strong">{sub.title}</p>
                  <p className="text-xs text-muted-foreground glass-text">
                    {sub.author} · {sub.file_size_mb.toFixed(1)} MB
                    {sub.tags && <span> · {sub.tags}</span>}
                  </p>
                  {sub.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground glass-text">{sub.description}</p>
                  )}
                  {sub.review_note && (
                    <p className="mt-1 text-xs text-secondary">{sub.review_note}</p>
                  )}
                  <p className="mt-1 text-xs text-muted-foreground glass-text">
                    {sub.created_at ? new Date(sub.created_at).toLocaleString(getIntlLocale(language)) : ''}
                  </p>
                </div>

                {sub.status === 'pending' && (
                  <div className="flex shrink-0 items-center gap-1">
                    {reviewingId === sub.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          value={reviewNotes[sub.id] || ''}
                          onChange={(e) => setReviewNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                          placeholder={t('admin.review_note')}
                          className="w-40 rounded-lg bg-accent/30 px-2 py-1 text-xs text-foreground"
                        />
                        <button
                          type="button"
                          onClick={() => handleReview(sub.id, 'approved')}
                          className="rounded-lg bg-secondary/20 p-1.5 hover:bg-secondary/30"
                          aria-label="Approve"
                        >
                          <CheckCircle2 className="size-4 text-secondary" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReview(sub.id, 'rejected')}
                          className="rounded-lg bg-destructive/10 p-1.5 hover:bg-destructive/20"
                          aria-label="Reject"
                        >
                          <XCircle className="size-4 text-destructive" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => { setReviewingId(null); setReviewNotes((prev) => { const next = { ...prev }; delete next[sub.id]; return next }) }}
                          className="text-xs text-muted-foreground hover:text-foreground glass-text"
                        >
                          {t('common.cancel')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReviewingId(sub.id)}
                        className="rounded-xl bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 glass-text"
                      >
                        {t('admin.review')}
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
