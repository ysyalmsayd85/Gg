import { describe, it, expect } from 'vitest'
import { isCheckedInToday, utcToday } from '@/lib/utils/gamification-day'

describe('utcToday', () => {
  it('formats the UTC calendar day', () => {
    expect(utcToday(new Date('2026-09-26T23:18:00Z'))).toBe('2026-09-26')
    expect(utcToday(new Date('2026-09-27T00:00:00Z'))).toBe('2026-09-27')
  })

  it('ignores the local calendar day', () => {
    // 23:18 UTC is already the next day in Riyadh (+03:00) and in Kolkata
    // (+05:30) — the helper must still report the UTC day.
    const d = new Date('2026-09-26T23:18:00Z')
    expect(utcToday(d)).toBe('2026-09-26')
  })
})

describe('isCheckedInToday', () => {
  const now = new Date('2026-09-26T23:18:00Z')

  it('is true when the last active date is the current UTC day', () => {
    expect(isCheckedInToday('2026-09-26', now)).toBe(true)
  })

  it('is false for an earlier day', () => {
    expect(isCheckedInToday('2026-09-25', now)).toBe(false)
  })

  it('is false for a future day', () => {
    expect(isCheckedInToday('2026-09-27', now)).toBe(false)
  })

  it('tolerates a full ISO timestamp, not just a bare date', () => {
    expect(isCheckedInToday('2026-09-26T21:04:11Z', now)).toBe(true)
  })

  it('treats a missing date as not checked in', () => {
    expect(isCheckedInToday(null, now)).toBe(false)
    expect(isCheckedInToday(undefined, now)).toBe(false)
    expect(isCheckedInToday('', now)).toBe(false)
  })

  it('rejects unparsable values instead of guessing', () => {
    expect(isCheckedInToday('not-a-date', now)).toBe(false)
    expect(isCheckedInToday('0000-00-00', now)).toBe(false)
  })

  it('disagrees with a local-date comparison near the UTC day boundary', () => {
    // The regression: a local-calendar check would say "not today" here and
    // re-enable a check-in that the backend rejects with 409 CONFLICT.
    const lastActive = '2026-09-26'
    const localDayInRiyadh = new Date(now).toLocaleDateString('en-CA', {
      timeZone: 'Asia/Riyadh',
    })
    expect(localDayInRiyadh).toBe('2026-09-27')
    expect(isCheckedInToday(lastActive, now)).toBe(true)
  })
})
