import { describe, it, expect } from 'vitest'

// T4: the backend-contract registry enumerates every pending contract the
// frontend depends on, with the agreed endpoints and current status.
import { PENDING_CONTRACTS, getContract } from '@/lib/api/contracts'

describe('backend contract registry', () => {
  it('enumerates the known pending contracts', () => {
    const ids = PENDING_CONTRACTS.map((c) => c.id)
    expect(ids).toEqual(
      expect.arrayContaining([
        'HIGHLIGHTS',
        'READING_PROGRESS_SYNC',
        'AUTH_REFRESH_COOKIE',
        'PRIVACY_PREFERENCES',
        'AI_BOOK_CONTEXT',
        'TWO_FA_STATUS',
        'ADMIN_RESTORE_BACKUP',
        'BOOK_CONTENT',
      ]),
    )
  })

  it('every contract declares at least one endpoint', () => {
    for (const c of PENDING_CONTRACTS) {
      expect(c.endpoints.length).toBeGreaterThan(0)
      expect(c.expected).toBeTruthy()
    }
  })

  it('getContract resolves by id and supports gated flags', () => {
    expect(getContract('HIGHLIGHTS')?.featureFlag).toBe('HIGHLIGHTS')
    // Phase 0: PRIVACY_PREFERENCES and ADMIN_RESTORE_BACKUP were confirmed
    // against docs/handoff/openapi.json and flipped to 'verified'.
    expect(getContract('PRIVACY_PREFERENCES')?.status).toBe('verified')
    expect(getContract('ADMIN_RESTORE_BACKUP')?.status).toBe('verified')
    expect(getContract('READING_PROGRESS_SYNC')?.status).toBe('pending')
    expect(getContract('MISSING')).toBeUndefined()
  })
})
