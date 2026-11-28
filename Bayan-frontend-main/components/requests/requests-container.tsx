'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { useRequests } from '@/lib/hooks/use-requests'
import { useLanguage } from '@/lib/hooks/use-language'
import { RequestsScreen } from './requests-screen'
import { loadDev } from '@/lib/utils/load-dev'
const requestFixtures = loadDev<typeof import('@/lib/dev-fixtures/requests')>('requests')
import type { BookRequest as DisplayBookRequest, RequestStatus } from '@/lib/types/requests'
import type { BookRequest as APIBookRequest } from '@/lib/api/requests'
import { booksApi } from '@/lib/api/books'
import { buildRequestTimeline, type TimelineLabelKey } from '@/lib/utils/request-timeline'

type Translate = (key: TimelineLabelKey) => string

function toDisplay(api: APIBookRequest, t: Translate): DisplayBookRequest {
  const status = (api.status?.toUpperCase() as RequestStatus) || 'PENDING'
  return {
    id: api.request_id,
    title: api.title,
    author: api.author,
    notes: api.notes,
    dateRequested: api.requested_at ?? api.created_at ?? new Date().toISOString(),
    status,
    progress: typeof api.progress === 'number' ? api.progress : undefined,
    estimatedTimeRemaining: api.estimated_time_remaining,
    timeline: buildRequestTimeline(status, api.requested_at ?? api.created_at, t),
  }
}

export function RequestsContainer() {
  const { t } = useLanguage()
  const { requests, createRequest, cancelRequest, error, retry, loading } = useRequests()
  const searchParams = useSearchParams()
  const bookId = searchParams.get('bookId')

  const initialTitle = useMemo(() => {
    return bookId ? t('request.related_request', { bookId }) : ''
  }, [bookId])

  // R5-03: the plan's Phase 5 activity 2 asks for "author auto-fill from
  // ?bookId=" — the request form used to prefill only a generic title and left
  // the author blank, so the flow that motivates it ("request similar to this
  // book" from the book page) still needed the author typed by hand. Resolve
  // the book once and hand its author down. A missing/anon-invisible book is
  // not an error here: the field simply stays empty and the form still works.
  const [initialAuthor, setInitialAuthor] = useState('')
  useEffect(() => {
    if (!bookId) {
      setInitialAuthor('')
      return
    }
    const id = Number.parseInt(bookId, 10)
    if (Number.isNaN(id)) {
      setInitialAuthor('')
      return
    }
    let cancelled = false
    booksApi
      .getById(id)
      .then((res) => {
        if (!cancelled) setInitialAuthor(res.data.author ?? '')
      })
      .catch(() => {
        if (!cancelled) setInitialAuthor('')
      })
    return () => { cancelled = true }
  }, [bookId])

  const displayRequests = useMemo(() => {
    if (requests.length > 0) return requests.map((r) => toDisplay(r, t))
    return requestFixtures ? requestFixtures.mockRequests : []
  }, [requests, t])

  const onSubmit = useCallback(
    async (values: { title: string; author: string; notes: string }) => {
      try {
        await createRequest({
          title: values.title.trim(),
          author: values.author.trim() || undefined,
          notes: values.notes.trim() || undefined,
          book_id: bookId ? parseInt(bookId, 10) : undefined,
        } as Parameters<typeof createRequest>[0] & { book_id?: number })
      } catch {
        toast.error(t('request.create_error'))
      }
    },
    [createRequest, bookId, t],
  )

  return (
    <RequestsScreen
      initialRequests={displayRequests}
      onSubmit={onSubmit}
      initialTitle={initialTitle}
      initialAuthor={initialAuthor}
      onCancel={cancelRequest}
      error={error}
      onRetry={retry}
      loading={loading}
    />
  )
}
