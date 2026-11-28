'use client'

import { useCallback } from 'react'
import { STORAGE_KEYS } from '@/lib/api/constants'
import { decodeJwtPayload } from '@/lib/utils/jwt'
import { sanitizeRedirect } from '@/lib/utils/redirect'
import { useLanguage } from '@/lib/hooks/use-language'

const BUILD_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID

export type GoogleSignInStatus = 'no_client_id' | 'ready'

export interface UseGoogleSignInOptions {
  clientId?: string
  /** T4.2: validated post-login target persisted across the Google round trip. */
  redirectTo?: string
  onError?: (message: string) => void
}

function generateNonce(): string {
  const arr = new Uint8Array(16)
  crypto.getRandomValues(arr)
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')
}

function setSessionFlag(key: string, value: string): void {
  try { sessionStorage.setItem(key, value) } catch {}
}

function getSessionFlag(key: string): string | null {
  try { return sessionStorage.getItem(key) } catch { return null }
}

function removeSessionFlag(key: string): void {
  try { sessionStorage.removeItem(key) } catch {}
}

export interface GoogleCredentialVerification {
  valid: boolean
  reason?: 'malformed' | 'expired' | 'untrusted_issuer' | 'audience_mismatch' | 'nonce_mismatch' | 'nonce_missing'
  payload?: Record<string, unknown>
}

/**
 * T4.2 ("verify nonce at minimum"): verifies the id_token Google returns via
 * the implicit redirect BEFORE it is forwarded to the API. Checks are
 * fail-closed: structure, expiry, issuer, audience and — when we initiated
 * the flow ourselves (nonce stored in sessionStorage) — the OIDC nonce echo.
 * A missing stored nonce means the flow was not started by this client, so
 * the credential is rejected.
 *
 * The full fix remains the authorization-code + PKCE flow with server-side
 * nonce verification [BE]; until then this hardens the implicit flow.
 */
export function verifyGoogleIdToken(
  idToken: string,
  opts: { clientId?: string } = {},
): GoogleCredentialVerification {
  const payload = decodeJwtPayload(idToken)
  if (!payload) return { valid: false, reason: 'malformed' }

  if (typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now()) {
    return { valid: false, reason: 'expired', payload }
  }
  const iss = typeof payload.iss === 'string' ? payload.iss : ''
  if (iss !== 'accounts.google.com' && iss !== 'https://accounts.google.com') {
    return { valid: false, reason: 'untrusted_issuer', payload }
  }
  if (opts.clientId) {
    const aud = payload.aud
    const audList = Array.isArray(aud) ? aud.map(String) : [String(aud)]
    if (!audList.includes(opts.clientId)) {
      return { valid: false, reason: 'audience_mismatch', payload }
    }
  }

  // Consume the stored nonce exactly once.
  const expectedNonce = getSessionFlag(STORAGE_KEYS.OAUTH_NONCE)
  removeSessionFlag(STORAGE_KEYS.OAUTH_NONCE)
  if (!expectedNonce) return { valid: false, reason: 'nonce_missing', payload }
  if (payload.nonce !== expectedNonce) {
    return { valid: false, reason: 'nonce_mismatch', payload }
  }

  return { valid: true, payload }
}

/** Consumes (and clears) the post-login target persisted before redirecting to Google. */
export function consumeStoredRedirect(): string | null {
  const stored = sanitizeRedirect(getSessionFlag(STORAGE_KEYS.OAUTH_REDIRECT))
  removeSessionFlag(STORAGE_KEYS.OAUTH_REDIRECT)
  return stored === '/' ? null : stored
}

export function useGoogleSignIn({ clientId, redirectTo, onError }: UseGoogleSignInOptions) {
  const { t } = useLanguage()
  const CLIENT_ID = clientId || BUILD_CLIENT_ID
  const status: GoogleSignInStatus = CLIENT_ID ? 'ready' : 'no_client_id'

  const signIn = useCallback(() => {
    if (!CLIENT_ID) {
      onError?.(t('auth.google_unavailable'))
      return
    }

    // T4.2: persist the nonce so the returned id_token can be verified, and
    // remember where the user was headed (?redirect=) — the query param does
    // not survive Google's round trip because redirect_uri must match the
    // registered origin+'/auth' exactly.
    const nonce = generateNonce()
    setSessionFlag(STORAGE_KEYS.OAUTH_NONCE, nonce)
    setSessionFlag(STORAGE_KEYS.OAUTH_REDIRECT, sanitizeRedirect(redirectTo))

    const params = new URLSearchParams({
      client_id: CLIENT_ID,
      response_type: 'id_token',
      redirect_uri: window.location.origin + '/auth',
      scope: 'openid profile email',
      nonce,
    })
    window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  }, [CLIENT_ID, redirectTo, onError])

  return { status, signIn, ready: status === 'ready' }
}
