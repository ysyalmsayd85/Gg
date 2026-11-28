'use client'

import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Trash2, Edit, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { adminApi } from '@/lib/api/admin'
import { useLanguage } from '@/lib/hooks/use-language'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

type TFunction = ReturnType<typeof useLanguage>['t']

interface IngestJobsTabProps {
  t: TFunction
}

type Job = {
  id: string
  object_key: string
  original_filename: string
  size_bytes: number
  status: string
  kind: string
  parent_job_id: string | null
  classification_hint: string | null
  extracted_title: string | null
  extracted_author: string | null
  category_id: number | null
  classification_confidence: number | null
  book_id: number | null
  error_detail: string | null
  child_counts: Record<string, number> | null
  created_at: string | null
  updated_at: string | null
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500/15 text-yellow-600',
  processing: 'bg-blue-500/15 text-blue-600',
  needs_review: 'bg-orange-500/15 text-orange-600',
  published: 'bg-green-500/15 text-green-600',
  duplicate: 'bg-gray-500/15 text-gray-600',
  failed: 'bg-red-500/15 text-red-600',
}

export function IngestJobsTab({ t }: IngestJobsTabProps) {
  const [jobs, setJobs] = useState<Job[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [editingJob, setEditingJob] = useState<Job | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editAuthor, setEditAuthor] = useState('')
  // D2: deletion is destructive and was previously a single unconditional
  // click. It now goes through a confirmation dialog naming the file.
  const [deleteTarget, setDeleteTarget] = useState<Job | null>(null)
  const [deletePending, setDeletePending] = useState(false)
  const pageSize = 15

  const fetchJobs = useCallback(async () => {
    setLoading(true)
    try {
      const params: Record<string, string | number> = { page, page_size: pageSize }
      if (statusFilter) params.status = statusFilter
      const res = await adminApi.getIngestJobs(params as { status?: string; page?: number; page_size?: number })
      setJobs(res.data.items)
      setTotal(res.data.total)
      setLoadError(false)
    } catch {
      // A transient toast is not enough: when the request fails the table below
      // falls through to the empty state, and "No data available" then reads as
      // "there are no jobs" rather than "we could not ask". Rate limiting makes
      // this reachable in normal use. Flag it inline and announced instead.
      setLoadError(true)
      toast.error(t('admin.failed_to_load_jobs'))
    } finally {
      setLoading(false)
    }
  }, [page, statusFilter])

  useEffect(() => { fetchJobs() }, [fetchJobs])

  const handleRetry = useCallback(async (jobId: string) => {
    try {
      await adminApi.retryIngestJob(jobId)
      fetchJobs()
    } catch {
      toast.error(t('admin.failed_to_retry_job'))
    }
  }, [fetchJobs, t])

  const handleDelete = useCallback(async (jobId: string) => {
    setDeletePending(true)
    try {
      await adminApi.deleteIngestJob(jobId)
      toast.success(t('admin.job_deleted'))
      setDeleteTarget(null)
      fetchJobs()
    } catch {
      toast.error(t('admin.failed_to_delete_job'))
    } finally {
      setDeletePending(false)
    }
  }, [fetchJobs, t])

  const handleSaveEdit = useCallback(async () => {
    if (!editingJob) return
    try {
      await adminApi.updateIngestJob(editingJob.id, { title: editTitle, author: editAuthor })
      setEditingJob(null)
      fetchJobs()
    } catch {
      toast.error(t('admin.failed_to_update_job'))
    }
  }, [editingJob, editTitle, editAuthor, fetchJobs, t])

  const totalPages = Math.ceil(total / pageSize)

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
          className="rounded-xl bg-accent/30 px-3 py-2 text-sm text-foreground"
        >
          <option value="">{t('admin.all_statuses')}</option>
          <option value="pending">{t('admin.status_pending')}</option>
          <option value="processing">{t('admin.status_processing')}</option>
          <option value="needs_review">{t('admin.status_needs_review')}</option>
          <option value="published">{t('admin.status_published')}</option>
          <option value="duplicate">{t('admin.status_duplicate')}</option>
          <option value="failed">{t('admin.status_failed')}</option>
        </select>
        <span className="text-sm text-muted-foreground">{total} jobs</span>
      </div>

      {loadError ? (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-6 text-center">
          <p className="text-sm font-semibold text-destructive">{t('admin.failed_to_load_jobs')}</p>
          <button
            type="button"
            onClick={() => void fetchJobs()}
            className="mt-3 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground transition-colors hover:brightness-110"
          >
            {t('common.retry')}
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{t('common.no_data')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/60 text-left text-muted-foreground">
                  <th scope="col" className="pb-3 pr-4 font-medium">{t('admin.th_file')}</th>
                  <th scope="col" className="pb-3 pr-4 font-medium">{t('admin.th_status')}</th>
                  <th scope="col" className="pb-3 pr-4 font-medium">{t('admin.title')}</th>
                  <th scope="col" className="pb-3 pr-4 font-medium">{t('admin.author')}</th>
                  <th scope="col" className="pb-3 font-medium">{t('admin.th_actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {jobs.map((job) => (
                <tr key={job.id} className="group">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-foreground">{job.original_filename}</p>
                    <p className="text-xs text-muted-foreground">
                      {(job.size_bytes / 1024 / 1024).toFixed(1)} MB
                      {job.classification_confidence && <span> · {(job.classification_confidence * 100).toFixed(0)}%</span>}
                    </p>
                  </td>
                  <td className="py-3 pr-4">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[job.status] ?? 'bg-muted text-muted-foreground'}`}>
                      {job.status}
                    </span>
                    {job.error_detail && <p className="mt-1 max-w-[200px] truncate text-xs text-destructive">{job.error_detail}</p>}
                  </td>
                  <td className="py-3 pr-4 text-foreground">{job.extracted_title ?? '—'}</td>
                  <td className="py-3 pr-4 text-foreground">{job.extracted_author ?? '—'}</td>
                  <td className="py-3">
                    <div className="flex items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                      {job.status === 'needs_review' && (
                        <button
                          type="button"
                          onClick={() => { setEditingJob(job); setEditTitle(job.extracted_title ?? ''); setEditAuthor(job.extracted_author ?? '') }}
                          className="rounded-lg p-1.5 hover:bg-accent"
                          aria-label={t('admin.edit_job_named', { name: job.original_filename })}
                        >
                          <Edit className="size-4" aria-hidden="true" />
                        </button>
                      )}
                      {(job.status === 'failed' || job.status === 'duplicate') && (
                        <button
                          type="button"
                          onClick={() => handleRetry(job.id)}
                          className="rounded-lg p-1.5 hover:bg-accent"
                          aria-label={t('admin.retry_job_named', { name: job.original_filename })}
                        >
                          <RefreshCw className="size-4" aria-hidden="true" />
                        </button>
                      )}
                      {job.book_id && (
                        <a
                          href={`/book/${job.book_id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg p-1.5 hover:bg-accent"
                          aria-label={t('admin.view_book_named', { name: job.original_filename })}
                        >
                          <ExternalLink className="size-4" aria-hidden="true" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(job)}
                        className="rounded-lg p-1.5 hover:bg-destructive/10 text-destructive"
                        aria-label={t('admin.delete_job_named', { name: job.original_filename })}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded-lg p-2 hover:bg-accent disabled:opacity-30"
            aria-label={t('admin.prev_page')}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <span className="text-sm text-muted-foreground">{page} / {totalPages}</span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="rounded-lg p-2 hover:bg-accent disabled:opacity-30"
            aria-label={t('admin.next_page')}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <Dialog open={editingJob !== null} onOpenChange={(open) => { if (!open) setEditingJob(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('admin.edit_job')}</DialogTitle>
            <DialogDescription>{t('admin.edit_job_desc', { name: editingJob?.original_filename ?? '' })}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label htmlFor="ingest-edit-title" className="mb-1 block text-xs font-medium text-muted-foreground glass-text">{t('admin.title')}</label>
              <input
                id="ingest-edit-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-xl bg-accent/30 px-3 py-2 text-sm text-foreground"
              />
            </div>
            <div>
              <label htmlFor="ingest-edit-author" className="mb-1 block text-xs font-medium text-muted-foreground glass-text">{t('admin.author')}</label>
              <input
                id="ingest-edit-author"
                value={editAuthor}
                onChange={(e) => setEditAuthor(e.target.value)}
                className="w-full rounded-xl bg-accent/30 px-3 py-2 text-sm text-foreground"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingJob(null)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={handleSaveEdit}>
              {t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* D2: destructive delete always asks first, and names the file. */}
      <Dialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open && !deletePending) setDeleteTarget(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('admin.confirm_delete_job_title')}</DialogTitle>
            <DialogDescription>
              {t('admin.confirm_delete_job_desc', { name: deleteTarget?.original_filename ?? '' })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deletePending}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => { if (deleteTarget) void handleDelete(deleteTarget.id) }}
              disabled={deletePending}
            >
              {deletePending ? t('common.loading') : t('admin.delete_job_confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
