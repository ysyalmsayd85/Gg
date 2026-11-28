import { describe, it, expect } from 'vitest'
import { buildRequestTimeline } from '@/lib/utils/request-timeline'
import type { RequestStatus } from '@/lib/types/requests'

// T3.3: the requests timeline must be derived from the request status enum
// instead of rendering hardcoded empty arrays.
const labelFor = (key: string) => key

const states = (status: RequestStatus) =>
  buildRequestTimeline(status, '2026-01-01T00:00:00Z', labelFor).map((s) => s.state)

describe('buildRequestTimeline', () => {
  it('always marks the submitted step done and stamps the request date', () => {
    const steps = buildRequestTimeline('PENDING', '2026-01-01T00:00:00Z', labelFor)
    expect(steps[0]).toMatchObject({ id: 'submitted', state: 'done', timestamp: '2026-01-01T00:00:00Z' })
    expect(steps).toHaveLength(4)
  })

  it('shows QUEUED as the current waiting step', () => {
    const steps = buildRequestTimeline('QUEUED', undefined, labelFor)
    expect(steps[1]).toMatchObject({ id: 'waiting', label: 'request.queued', state: 'current' })
    expect(steps[2].state).toBe('upcoming')
    expect(steps[3].state).toBe('upcoming')
  })

  it('shows PENDING as the current waiting step', () => {
    expect(states('PENDING')).toEqual(['done', 'current', 'upcoming', 'upcoming'])
  })

  it('shows PROCESSING at the searching step', () => {
    expect(states('PROCESSING')).toEqual(['done', 'done', 'current', 'upcoming'])
  })

  it('marks every step done when FULFILLED', () => {
    const steps = buildRequestTimeline('FULFILLED', undefined, labelFor)
    expect(steps.map((s) => s.state)).toEqual(['done', 'done', 'done', 'done'])
    expect(steps[3]).toMatchObject({ id: 'outcome', label: 'request.fulfilled', state: 'done' })
  })

  it('fails the searching step when FAILED', () => {
    const steps = buildRequestTimeline('FAILED', undefined, labelFor)
    expect(steps[2]).toMatchObject({ id: 'searching', state: 'failed' })
    expect(steps[3]).toMatchObject({ id: 'outcome', label: 'request.failed', state: 'failed' })
  })

  it('fails the review step when REJECTED — searching never happened', () => {
    const steps = buildRequestTimeline('REJECTED', undefined, labelFor)
    expect(steps[1]).toMatchObject({ id: 'waiting', state: 'failed' })
    expect(steps[2].state).toBe('upcoming')
    expect(steps[3]).toMatchObject({ id: 'outcome', label: 'request.rejected', state: 'failed' })
  })

  it('falls back to PENDING semantics for unknown statuses', () => {
    expect(states('' as RequestStatus)).toEqual(['done', 'current', 'upcoming', 'upcoming'])
  })
})
