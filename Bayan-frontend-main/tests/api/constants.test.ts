import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  STORAGE_KEYS,
  RATE_LIMIT,
  TOKEN_STORE,
  REFRESH_COOKIE,
  isRefreshCookieEnabled,
  validateApiBaseUrl,
} from '@/lib/api/constants'

describe('constants', () => {
  it('has correct storage keys', () => {
    expect(STORAGE_KEYS.USER).toBe('bayan_user')
    expect(STORAGE_KEYS.LANGUAGE).toBe('bayan_language')
    expect(STORAGE_KEYS.REFRESH_TOKEN).toBe('bayan_refresh_token')
  })

  it('T4.2: has OAuth round-trip storage keys', () => {
    expect(STORAGE_KEYS.OAUTH_NONCE).toBe('bayan_oauth_nonce')
    expect(STORAGE_KEYS.OAUTH_REDIRECT).toBe('bayan_oauth_redirect')
  })

  it('has correct rate limit defaults', () => {
    expect(RATE_LIMIT.MAX_RETRIES).toBe(3)
    expect(RATE_LIMIT.BASE_DELAY_MS).toBe(1000)
    expect(RATE_LIMIT.LOGIN_MAX).toBe(5)
    expect(RATE_LIMIT.REGISTER_MAX).toBe(5)
    expect(RATE_LIMIT.GENERAL_MAX).toBe(60)
    expect(RATE_LIMIT.WINDOW_MINUTES).toBe(15)
  })

  it('has correct cookie name', () => {
    expect(REFRESH_COOKIE).toBe('bayan_refresh')
  })

  describe('isRefreshCookieEnabled (5.6 / V-001)', () => {
    afterEach(() => {
      delete process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE
    })

    it('defaults to ON (httpOnly-cookie contract) when the env var is unset', () => {
      delete process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE
      expect(isRefreshCookieEnabled()).toBe(true)
    })

    it('stays ON for an explicit "true"', () => {
      process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'true'
      expect(isRefreshCookieEnabled()).toBe(true)
    })

    it('requires an explicit "false" opt-out to restore the legacy interim transport', () => {
      process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'false'
      expect(isRefreshCookieEnabled()).toBe(false)
    })
  })
})

describe('TOKEN_STORE', () => {
  beforeEach(() => {
    sessionStorage.clear()
    localStorage.clear()
  })

  describe('refresh token', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('returns null when no refresh token stored', () => {
      expect(TOKEN_STORE.getRefresh()).toBeNull()
    })

    it('stores and retrieves refresh token', () => {
      TOKEN_STORE.setRefresh('test-token')
      expect(TOKEN_STORE.getRefresh()).toBe('test-token')
    })

    it('removes refresh token', () => {
      TOKEN_STORE.setRefresh('test-token')
      TOKEN_STORE.removeRefresh()
      expect(TOKEN_STORE.getRefresh()).toBeNull()
    })

    it('returns null when sessionStorage throws', () => {
      vi.stubGlobal('sessionStorage', {
        getItem: vi.fn(() => { throw new Error('fail') }),
        setItem: vi.fn(),
        removeItem: vi.fn(),
      })
      expect(TOKEN_STORE.getRefresh()).toBeNull()
    })

    it('tolerates setItem failure', () => {
      vi.stubGlobal('sessionStorage', {
        getItem: vi.fn(),
        setItem: vi.fn(() => { throw new Error('fail') }),
        removeItem: vi.fn(),
      })
      expect(() => TOKEN_STORE.setRefresh('token')).not.toThrow()
    })

    it('tolerates removeItem failure', () => {
      vi.stubGlobal('sessionStorage', {
        getItem: vi.fn(),
        setItem: vi.fn(),
        removeItem: vi.fn(() => { throw new Error('fail') }),
      })
      expect(() => TOKEN_STORE.removeRefresh()).not.toThrow()
    })
  })

  describe('user', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('returns null when no user stored', () => {
      expect(TOKEN_STORE.getUser()).toBeNull()
    })

    it('stores and retrieves user', () => {
      const user = { id: 1, name: 'Test' }
      TOKEN_STORE.setUser(user)
      expect(TOKEN_STORE.getUser()).toEqual(user)
    })

    it('removes user', () => {
      TOKEN_STORE.setUser({ id: 1 })
      TOKEN_STORE.removeUser()
      expect(TOKEN_STORE.getUser()).toBeNull()
    })

    it('returns null when localStorage throws', () => {
      vi.stubGlobal('localStorage', { getItem: vi.fn(() => { throw new Error('fail') }) })
      expect(TOKEN_STORE.getUser()).toBeNull()
    })

    it('returns null on JSON parse error', () => {
      vi.stubGlobal('localStorage', { getItem: vi.fn(() => 'not-json') })
      expect(TOKEN_STORE.getUser()).toBeNull()
    })

    it('tolerates setItem failure', () => {
      vi.stubGlobal('localStorage', {
        getItem: vi.fn(),
        setItem: vi.fn(() => { throw new Error('fail') }),
        removeItem: vi.fn(),
      })
      expect(() => TOKEN_STORE.setUser({ id: 1 })).not.toThrow()
    })

    it('tolerates removeItem failure', () => {
      vi.stubGlobal('localStorage', {
        getItem: vi.fn(),
        setItem: vi.fn(),
        removeItem: vi.fn(() => { throw new Error('fail') }),
      })
      expect(() => TOKEN_STORE.removeUser()).not.toThrow()
    })
  })
})

describe('validateApiBaseUrl', () => {
  it('accepts a deployed https URL', () => {
    expect(validateApiBaseUrl('https://bayan-backend-production.up.railway.app/api/v1')).toBeNull()
  })

  it('rejects an empty URL', () => {
    expect(validateApiBaseUrl('')).not.toBeNull()
    expect(validateApiBaseUrl('   ')).not.toBeNull()
  })

  it('rejects localhost and loopback URLs', () => {
    expect(validateApiBaseUrl('http://localhost:8000/api/v1')).not.toBeNull()
    expect(validateApiBaseUrl('http://127.0.0.1:8000/api/v1')).not.toBeNull()
    expect(validateApiBaseUrl('http://[::1]:8000/api/v1')).not.toBeNull()
  })

  it('accepts non-localhost http URLs (e.g. LAN deployments)', () => {
    expect(validateApiBaseUrl('http://api.bayan.example.com/api/v1')).toBeNull()
  })
})
