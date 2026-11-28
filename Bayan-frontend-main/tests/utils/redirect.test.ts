import { describe, it, expect } from 'vitest'
import { sanitizeRedirect, authRedirectUrl } from '@/lib/utils/redirect'

describe('sanitizeRedirect (T4.2)', () => {
  it('accepts plain in-app paths', () => {
    expect(sanitizeRedirect('/library')).toBe('/library')
    expect(sanitizeRedirect('/books/42?tab=1#reviews')).toBe('/books/42?tab=1#reviews')
  })

  it('keeps the root path', () => {
    expect(sanitizeRedirect('/')).toBe('/')
  })

  it('prepends a slash when missing', () => {
    expect(sanitizeRedirect('library')).toBe('/library')
  })

  it('falls back to / for empty or missing values', () => {
    expect(sanitizeRedirect(undefined)).toBe('/')
    expect(sanitizeRedirect('')).toBe('/')
  })

  it.each([
    '//evil.com',
    '/\\evil.com',
    'https://evil.com',
    'http://evil.com/path',
    'javascript:alert(1)',
    'data:text/html,<script>',
    '\\\\evil.com',
  ])('blocks off-site target: %s', (target) => {
    expect(sanitizeRedirect(target)).toBe('/')
  })

  it('does not allow encoded traversal tricks', () => {
    expect(sanitizeRedirect('//evil%2Ecom')).toBe('/')
    expect(sanitizeRedirect('/%2F%2Fevil.com')).toBe('/')
  })

  it('does not crash on malformed percent-encoding (M-1)', () => {
    expect(() => sanitizeRedirect('%')).not.toThrow()
    expect(sanitizeRedirect('%')).toBe('/%')
    expect(sanitizeRedirect('%2F%2Fevil')).toBe('/')
  })
})

describe('authRedirectUrl (Phase 5 D9)', () => {
  it('carries the intended path so post-login returns the user there', () => {
    expect(authRedirectUrl('/publish')).toBe('/auth?redirect=%2Fpublish')
    expect(authRedirectUrl('/requests')).toBe('/auth?redirect=%2Frequests')
  })

  it('round-trips through sanitizeRedirect / the auth page reader', () => {
    const url = new URL(authRedirectUrl('/library/submissions'), 'http://localhost')
    expect(sanitizeRedirect(url.searchParams.get('redirect'))).toBe('/library/submissions')
  })

  it('preserves query and hash on the destination', () => {
    const url = new URL(authRedirectUrl('/book/42?tab=reviews#new'), 'http://localhost')
    expect(sanitizeRedirect(url.searchParams.get('redirect'))).toBe('/book/42?tab=reviews#new')
  })

  it('never forwards an off-site destination', () => {
    // The client gates pass usePathname(), which is always same-origin, but
    // keep the helper closed if a caller ever hands it something else.
    expect(authRedirectUrl('https://evil.com')).toBe('/auth?redirect=%2F')
    expect(authRedirectUrl('//evil.com')).toBe('/auth?redirect=%2F')
  })
})
