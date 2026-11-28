export type RequestStatus = 'PENDING' | 'PROCESSING' | 'FULFILLED' | 'FAILED' | 'QUEUED' | 'REJECTED'

export type TimelineStep = {
  id: string
  label: string
  timestamp?: string
  state: 'done' | 'current' | 'upcoming' | 'failed'
}

export type BookRequest = {
  id: string
  title: string
  author?: string
  isbn?: string
  notes?: string
  dateRequested: string
  estimatedTimeRemaining?: string
  status: RequestStatus
  progress?: number
  timeline: TimelineStep[]
}

export const STATUS_LABELS: Record<RequestStatus, string> = {
  PENDING: 'request.pending',
  PROCESSING: 'request.processing',
  FULFILLED: 'request.fulfilled',
  FAILED: 'request.failed',
  QUEUED: 'request.queued',
  REJECTED: 'request.rejected',
}
