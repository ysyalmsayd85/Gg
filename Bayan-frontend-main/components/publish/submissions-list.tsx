'use client'

import { CheckCircle2, Clock, XCircle } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { useLanguage } from '@/lib/hooks/use-language'
import type { SubmissionOut } from '@/lib/api/publish'

interface SubmissionsListProps {
  submissions: SubmissionOut[]
  loading?: boolean
}

function StatusBadge({ status }: { status: SubmissionOut['status'] }) {
  const { t } = useLanguage()
  // The raw enum ('pending' | 'approved' | 'rejected') used to be rendered
  // verbatim, so every locale showed an untranslated machine token.
  const label =
    status === 'approved'
      ? t('publish.status_approved')
      : status === 'rejected'
        ? t('publish.status_rejected')
        : t('publish.status_pending')
  return (
    <span
      className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
        status === 'approved'
          ? 'bg-green-100 text-green-700'
          : status === 'rejected'
            ? 'bg-red-100 text-red-700'
            : 'bg-yellow-100 text-yellow-700'
      }`}
    >
      {status === 'approved' && <CheckCircle2 className="size-3" />}
      {status === 'rejected' && <XCircle className="size-3" />}
      {status === 'pending' && <Clock className="size-3" />}
      {label}
    </span>
  )
}

export function SubmissionsList({ submissions, loading = false }: SubmissionsListProps) {
  const { t } = useLanguage()

  if (loading) {
    return (
      <div className="flex flex-col gap-3" data-testid="submissions-loading">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    )
  }

  if (submissions.length === 0) {
    return (
      <p className="mt-4 text-center text-sm text-muted-foreground">
        {t('publish.no_submissions')}
      </p>
    )
  }

  return (
    <ul className="flex flex-col gap-3">
      {submissions.map((sub) => (
        <li key={sub.id} className="glass rounded-xl p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="glass-text-strong truncate font-heading text-sm font-bold text-foreground">{sub.title}</p>
              <p className="glass-text text-xs text-muted-foreground">{sub.author}</p>
              {sub.review_note && (
                <p className="glass-text mt-1 text-xs text-muted-foreground">{sub.review_note}</p>
              )}
            </div>
            <StatusBadge status={sub.status} />
          </div>
        </li>
      ))}
    </ul>
  )
}
