import type { RequestStatus, TimelineStep } from '@/lib/types/requests'

export type TimelineLabelKey =
  | 'request.timeline_submitted'
  | 'request.queued'
  | 'request.pending'
  | 'request.processing'
  | 'request.fulfilled'
  | 'request.failed'
  | 'request.rejected'

const KNOWN_STATUSES: RequestStatus[] = ['QUEUED', 'PENDING', 'PROCESSING', 'FULFILLED', 'FAILED', 'REJECTED']

/**
 * T3.3: derives the visible pipeline for a request from its status enum
 * (QUEUED → PENDING → PROCESSING → FULFILLED/FAILED/REJECTED) instead of
 * rendering a hardcoded empty timeline. Pure so it is unit-testable.
 */
export function buildRequestTimeline(
  rawStatus: RequestStatus,
  requestedAt: string | undefined,
  labelFor: (key: TimelineLabelKey) => string,
): TimelineStep[] {
  const status: RequestStatus = KNOWN_STATUSES.includes(rawStatus) ? rawStatus : 'PENDING'
  const waitingStatuses: RequestStatus[] = ['QUEUED', 'PENDING']
  const failedStatuses: RequestStatus[] = ['FAILED', 'REJECTED']
  const outcomeKey: Extract<TimelineLabelKey, 'request.fulfilled' | 'request.failed' | 'request.rejected'> =
    status === 'FULFILLED'
      ? 'request.fulfilled'
      : status === 'REJECTED'
        ? 'request.rejected'
        : 'request.failed'

  const rejectedDuringReview = status === 'REJECTED'

  return [
    {
      id: 'submitted',
      label: labelFor('request.timeline_submitted'),
      timestamp: requestedAt,
      state: 'done',
    },
    {
      id: 'waiting',
      label: labelFor(status === 'QUEUED' ? 'request.queued' : 'request.pending'),
      state: rejectedDuringReview
        ? 'failed'
        : waitingStatuses.includes(status)
          ? 'current'
          : 'done',
    },
    {
      id: 'searching',
      label: labelFor('request.processing'),
      state: status === 'PROCESSING'
        ? 'current'
        : status === 'FULFILLED'
          ? 'done'
          : status === 'FAILED'
            ? 'failed'
            : 'upcoming',
    },
    {
      id: 'outcome',
      label: labelFor(outcomeKey),
      state: status === 'FULFILLED' ? 'done' : failedStatuses.includes(status) ? 'failed' : 'upcoming',
    },
  ]
}
