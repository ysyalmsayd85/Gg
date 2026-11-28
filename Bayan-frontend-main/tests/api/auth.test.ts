import { describe, it, expect, vi, beforeEach } from 'vitest'
import { authApi } from '@/lib/api/auth'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: {
    post: vi.fn(),
    get: vi.fn(),
  },
}))

describe('authApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('register calls POST /auth/register', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { user_id: '1', tenant_id: 't1', message: 'ok' } })

    const result = await authApi.register({ email: 'a@b.com', password: 'pw', name: 'A', tenant_name: 'T' })

    expect(mockPost).toHaveBeenCalledWith('/auth/register', {
      email: 'a@b.com', password: 'pw', name: 'A', tenant_name: 'T',
    }, { withCredentials: true })
    expect(result.data.user_id).toBe('1')
  })

  it('login calls POST /auth/login', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { access_token: 'tok', refresh_token: 'rt', token_type: 'bearer', expires_in: 3600, user_id: '1', tenant_id: 't1' } })

    const result = await authApi.login({ email: 'a@b.com', password: 'pw' })

    expect(mockPost).toHaveBeenCalledWith('/auth/login', { email: 'a@b.com', password: 'pw' }, { withCredentials: true })
    expect(result.data.access_token).toBe('tok')
  })

  it('telegramLogin calls POST /auth/telegram', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { access_token: 'tok', refresh_token: 'rt', token_type: 'bearer', expires_in: 3600, user_id: '1', tenant_id: 't1' } })

    const payload = { auth_data: { id: '123', first_name: 'Test', auth_date: '1000000', hash: 'abc123' } }
    const result = await authApi.telegramLogin(payload)

    expect(mockPost).toHaveBeenCalledWith('/auth/telegram', payload, { withCredentials: true })
    expect(result.data.access_token).toBe('tok')
  })

  it('logout calls POST /auth/logout (cookie-mode default: empty body, credentials)', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { was_revoked: true } })

    const result = await authApi.logout('refresh-tok')

    // R6/§2.1: in cookie mode (default) the session is identified by the
    // httpOnly bayan_refresh cookie the browser attaches — the body is empty.
    expect(mockPost).toHaveBeenCalledWith('/auth/logout', {}, { withCredentials: true })
    expect(result.data.was_revoked).toBe(true)
  })

  it('logout posts the refresh token in the legacy body-transport opt-out', async () => {
    process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE = 'false'
    try {
      const mockPost = vi.mocked(apiClient.post)
      mockPost.mockResolvedValue({ data: { was_revoked: true } })

      const result = await authApi.logout('refresh-tok')

      expect(mockPost).toHaveBeenCalledWith('/auth/logout', { refresh_token: 'refresh-tok' })
      expect(result.data.was_revoked).toBe(true)
    } finally {
      delete process.env.NEXT_PUBLIC_AUTH_REFRESH_COOKIE
    }
  })

  it('getMe calls GET /users/me', async () => {
    const mockGet = vi.mocked(apiClient.get)
    const user = { id: '1', email: 'a@b.com', display_name: 'A', avatar_url: '', language: 'ar', status: 'active', tenant_id: 't1' }
    mockGet.mockResolvedValue({ data: user })

    const result = await authApi.getMe()

    expect(mockGet).toHaveBeenCalledWith('/users/me')
    expect(result.data.email).toBe('a@b.com')
  })

  it('verifyEmail calls POST /auth/verify-email', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { verified: true, user_id: '1' } })

    const result = await authApi.verifyEmail({ email: 'a@b.com', code: '1234' })

    expect(mockPost).toHaveBeenCalledWith('/auth/verify-email', { email: 'a@b.com', code: '1234' }, { withCredentials: true })
    expect(result.data.verified).toBe(true)
  })

  it('resendVerification calls POST /auth/resend-verification', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { message: 'sent' } })

    const result = await authApi.resendVerification({ email: 'a@b.com' })

    expect(mockPost).toHaveBeenCalledWith('/auth/resend-verification', { email: 'a@b.com' }, { withCredentials: true })
    expect(result.data.message).toBe('sent')
  })

  it('googleLogin calls POST /auth/google', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { access_token: 'tok', refresh_token: 'rt', token_type: 'bearer', expires_in: 3600, user_id: '1', tenant_id: 't1' } })

    const result = await authApi.googleLogin({ id_token: 'idtok' })

    expect(mockPost).toHaveBeenCalledWith('/auth/google', { id_token: 'idtok' }, { withCredentials: true })
    expect(result.data.access_token).toBe('tok')
  })

})
