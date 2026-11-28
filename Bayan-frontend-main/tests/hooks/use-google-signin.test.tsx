import { describe, it, expect, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import {
  verifyGoogleIdToken,
  consumeStoredRedirect,
  useGoogleSignIn,
} from '@/lib/hooks/use-google-signin'
import { STORAGE_KEYS } from '@/lib/api/constants'

const CLIENT_ID = 'test-client-id.apps.googleusercontent.com'

function b64url(obj: Record<string, unknown>): string {
  return btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function makeIdToken(payload: Record<string, unknown>): string {
  return `${b64url({ alg: 'RS256', kid: 'k1' })}.${b64url(payload)}.fake-signature`
}

function validPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    iss: 'https://accounts.google.com',
    aud: CLIENT_ID,
    exp: Math.floor(Date.now() / 1000) + 600,
    nonce: 'nonce-123',
    sub: 'user-1',
    email: 'u@example.com',
    ...overrides,
  }
}

describe('verifyGoogleIdToken (T4.2)', () => {
  afterEach(() => {
    sessionStorage.clear()
  })

  it('accepts a well-formed token whose nonce echoes the stored one', () => {
    sessionStorage.setItem(STORAGE_KEYS.OAUTH_NONCE, 'nonce-123')
    const res = verifyGoogleIdToken(makeIdToken(validPayload()), { clientId: CLIENT_ID })
    expect(res.valid).toBe(true)
    expect(res.payload?.email).toBe('u@example.com')
  })

  it('consumes the stored nonce exactly once', () => {
    sessionStorage.setItem(STORAGE_KEYS.OAUTH_NONCE, 'nonce-123')
    verifyGoogleIdToken(makeIdToken(validPayload()), { clientId: CLIENT_ID })
    // second use of a replayed token must fail — the nonce is gone
    const res = verifyGoogleIdToken(makeIdToken(validPayload()), { clientId: CLIENT_ID })
    expect(res).toMatchObject({ valid: false, reason: 'nonce_missing' })
  })

  it('rejects malformed tokens', () => {
    sessionStorage.setItem(STORAGE_KEYS.OAUTH_NONCE, 'nonce-123')
    expect(verifyGoogleIdToken('not-a-jwt')).toMatchObject({ valid: false, reason: 'malformed' })
    expect(verifyGoogleIdToken('')).toMatchObject({ valid: false, reason: 'malformed' })
  })

  it('rejects expired tokens', () => {
    sessionStorage.setItem(STORAGE_KEYS.OAUTH_NONCE, 'nonce-123')
    const res = verifyGoogleIdToken(
      makeIdToken(validPayload({ exp: Math.floor(Date.now() / 1000) - 10 })),
      { clientId: CLIENT_ID },
    )
    expect(res).toMatchObject({ valid: false, reason: 'expired' })
  })

  it('rejects tokens with exp missing', () => {
    sessionStorage.setItem(STORAGE_KEYS.OAUTH_NONCE, 'nonce-123')
    const { exp: _exp, ...noExp } = validPayload()
    expect(verifyGoogleIdToken(makeIdToken(noExp), { clientId: CLIENT_ID })).toMatchObject({
      valid: false,
      reason: 'expired',
    })
  })

  it.each(['https://evil.example', 'accounts.evil.com'])(
    'rejects untrusted issuer: %s',
    (iss) => {
      sessionStorage.setItem(STORAGE_KEYS.OAUTH_NONCE, 'nonce-123')
      const res = verifyGoogleIdToken(makeIdToken(validPayload({ iss })), { clientId: CLIENT_ID })
      expect(res).toMatchObject({ valid: false, reason: 'untrusted_issuer' })
    },
  )

  it('rejects tokens issued for another audience', () => {
    sessionStorage.setItem(STORAGE_KEYS.OAUTH_NONCE, 'nonce-123')
    const res = verifyGoogleIdToken(makeIdToken(validPayload({ aud: 'other-client' })), {
      clientId: CLIENT_ID,
    })
    expect(res).toMatchObject({ valid: false, reason: 'audience_mismatch' })
  })

  it('accepts tokens listing our client among multiple audiences', () => {
    sessionStorage.setItem(STORAGE_KEYS.OAUTH_NONCE, 'nonce-123')
    const res = verifyGoogleIdToken(
      makeIdToken(validPayload({ aud: ['other-client', CLIENT_ID] })),
      { clientId: CLIENT_ID },
    )
    expect(res.valid).toBe(true)
  })

  it('rejects when the nonce does not match', () => {
    sessionStorage.setItem(STORAGE_KEYS.OAUTH_NONCE, 'nonce-123')
    const res = verifyGoogleIdToken(makeIdToken(validPayload({ nonce: 'attacker-nonce' })), {
      clientId: CLIENT_ID,
    })
    expect(res).toMatchObject({ valid: false, reason: 'nonce_mismatch' })
  })

  it('fails closed when no nonce was stored (flow not started by this client)', () => {
    sessionStorage.removeItem(STORAGE_KEYS.OAUTH_NONCE)
    const res = verifyGoogleIdToken(makeIdToken(validPayload()), { clientId: CLIENT_ID })
    expect(res).toMatchObject({ valid: false, reason: 'nonce_missing' })
  })
})

describe('consumeStoredRedirect (T4.2)', () => {
  afterEach(() => {
    sessionStorage.clear()
  })

  it('returns and clears a stored target', () => {
    sessionStorage.setItem(STORAGE_KEYS.OAUTH_REDIRECT, '/library')
    expect(consumeStoredRedirect()).toBe('/library')
    expect(sessionStorage.getItem(STORAGE_KEYS.OAUTH_REDIRECT)).toBeNull()
  })

  it('returns null when nothing is stored or the value is off-site', () => {
    expect(consumeStoredRedirect()).toBeNull()
    sessionStorage.setItem(STORAGE_KEYS.OAUTH_REDIRECT, '//evil.com')
    expect(consumeStoredRedirect()).toBeNull()
    expect(sessionStorage.getItem(STORAGE_KEYS.OAUTH_REDIRECT)).toBeNull()
  })
})

describe('useGoogleSignIn (T4.2)', () => {
  const originalLocation = window.location

  function stubLocation(): { href: string; origin: string } {
    const loc = { href: '', origin: 'https://app.bayan.dev' }
    Object.defineProperty(window, 'location', { value: loc, writable: true, configurable: true })
    return loc
  }

  afterEach(() => {
    Object.defineProperty(window, 'location', { value: originalLocation, configurable: true })
    sessionStorage.clear()
  })

  it('reports no_client_id when no client id is available', () => {
    const { result } = renderHook(() =>
      useGoogleSignIn({ clientId: undefined, onError: () => undefined }),
    )
    expect(result.current.status).toBe('no_client_id')
    expect(result.current.ready).toBe(false)
  })

  it('persists nonce + redirect and navigates to Google with response_type=id_token', () => {
    const loc = stubLocation()
    const { result } = renderHook(() => useGoogleSignIn({ clientId: CLIENT_ID, redirectTo: '/library' }))

    result.current.signIn()

    const storedNonce = sessionStorage.getItem(STORAGE_KEYS.OAUTH_NONCE)
    expect(storedNonce).toMatch(/^[0-9a-f]{32}$/)
    expect(sessionStorage.getItem(STORAGE_KEYS.OAUTH_REDIRECT)).toBe('/library')

    expect(loc.href).toContain('https://accounts.google.com/o/oauth2/v2/auth')
    const url = new URL(loc.href)
    expect(url.searchParams.get('response_type')).toBe('id_token')
    expect(url.searchParams.get('client_id')).toBe(CLIENT_ID)
    expect(url.searchParams.get('redirect_uri')).toBe('https://app.bayan.dev/auth')
    expect(url.searchParams.get('nonce')).toBe(storedNonce)
  })

  it('does not navigate when no client id is configured', () => {
    const loc = stubLocation()
    let errorCount = 0
    const { result } = renderHook(() =>
      useGoogleSignIn({ clientId: undefined, onError: () => { errorCount += 1 } }),
    )

    result.current.signIn()

    expect(errorCount).toBe(1)
    expect(loc.href).toBe('')
    expect(sessionStorage.getItem(STORAGE_KEYS.OAUTH_NONCE)).toBeNull()
  })
})
