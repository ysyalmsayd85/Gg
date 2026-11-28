import { describe, it, expect } from 'vitest'
import {
  API_BASE_URL,
  validateApiBaseUrl,
  REFRESH_COOKIE,
} from '@/lib/api/constants'

describe('lib/api/constants', () => {
  it('exposes a base URL', () => {
    expect(API_BASE_URL).toMatch(/^https?:\/\//)
  })

  it('flags an empty base URL', () => {
    expect(validateApiBaseUrl('')).toContain('empty')
  })

  it('flags localhost and loopback base URLs', () => {
    expect(validateApiBaseUrl('http://localhost:8000')).toContain('localhost')
    expect(validateApiBaseUrl('http://127.0.0.1:8000')).toContain('localhost')
    expect(validateApiBaseUrl('HTTP://[::1]:8080')).toContain('localhost')
  })

  it('accepts a production base URL', () => {
    expect(validateApiBaseUrl('https://api.example.com')).toBeNull()
  })

  it('has the correct refresh cookie name', () => {
    expect(REFRESH_COOKIE).toBe('bayan_refresh')
  })
})