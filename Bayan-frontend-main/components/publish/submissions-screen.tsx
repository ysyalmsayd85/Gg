'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, FileText } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { publishApi, SubmissionOut } from '@/lib/api/publish'
import { ErrorState } from '@/components/ui/error-state'
import { SubmissionsList } from './submissions-list'

export function SubmissionsScreen() {
  const { t, direction } = useLanguage()
  const router = useRouter()
  const [submissions, setSubmissions] = useState<SubmissionOut[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const loadSubmissions = useCallback(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    publishApi.getMySubmissions({ limit: 50 })
      .then((res) => {
        if (!cancelled) setSubmissions(res.data.submissions)
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => loadSubmissions(), [loadSubmissions])

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-4 py-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label={t('common.back')}
          className="grid size-10 place-items-center rounded-full border border-border text-foreground transition-colors hover:bg-muted"
        >
          <ArrowRight className={`size-5 ${direction === 'rtl' ? 'rotate-180' : ''}`} />
        </button>
        <div>
          <h1 className="font-heading text-xl font-bold text-foreground">{t('publish.submissions_title')}</h1>
        </div>
      </div>

      {error ? (
        <ErrorState
          title={t('publish.submissions_error')}
          retryLabel={t('common.retry')}
          onRetry={loadSubmissions}
        />
      ) : (
        <section aria-label={t('publish.submissions_title')} data-testid="submissions-section">
          {!loading && submissions.length > 0 && (
            <h2 className="glass-text mb-3 flex items-center gap-2 text-lg font-bold text-foreground">
              <FileText className="size-5" />
              {t('publish.my_submissions')}
            </h2>
          )}
          <SubmissionsList submissions={submissions} loading={loading} />
        </section>
      )}
    </main>
  )
}
