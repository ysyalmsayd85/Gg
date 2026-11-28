import { describe, it, expect, vi, beforeEach } from 'vitest'
import { accountApi } from '@/lib/api/account'
import apiClient from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: {
    post: vi.fn(),
    get: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('accountApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('changePassword calls PUT /users/me/password', async () => {
    const mockPut = vi.mocked(apiClient.put)
    mockPut.mockResolvedValue({ data: { message: 'Password changed' } })
    const result = await accountApi.changePassword({ current_password: 'old', new_password: 'new' })
    expect(mockPut).toHaveBeenCalledWith('/users/me/password', { current_password: 'old', new_password: 'new' })
    expect(result.data.message).toBe('Password changed')
  })

  it('forgotPassword calls POST /auth/forgot-password', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { message: 'Check email' } })
    const result = await accountApi.forgotPassword({ email: 'a@b.com' })
    expect(mockPost).toHaveBeenCalledWith('/auth/forgot-password', { email: 'a@b.com' })
    expect(result.data.message).toBe('Check email')
  })

  it('resetPassword calls POST /auth/reset-password', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { message: 'Password reset' } })
    const result = await accountApi.resetPassword({ token: 'tok', new_password: 'new' })
    expect(mockPost).toHaveBeenCalledWith('/auth/reset-password', { token: 'tok', new_password: 'new' })
    expect(result.data.message).toBe('Password reset')
  })

  it('changeEmail calls POST /users/me/email/change', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { message: 'Check new email' } })
    const result = await accountApi.changeEmail({ new_email: 'new@b.com' })
    expect(mockPost).toHaveBeenCalledWith('/users/me/email/change', { new_email: 'new@b.com' })
    expect(result.data.message).toBe('Check new email')
  })

  it('confirmEmailChange calls POST /users/me/email/confirm', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { message: 'Email changed', email: 'new@b.com' } })
    const result = await accountApi.confirmEmailChange({ code: '123456' })
    expect(mockPost).toHaveBeenCalledWith('/users/me/email/confirm', { code: '123456' })
    expect(result.data.email).toBe('new@b.com')
  })

  it('setup2fa calls POST /users/me/2fa/setup', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { provisioning_uri: 'otpauth://...', recovery_codes: ['code1'] } })
    const result = await accountApi.setup2fa()
    expect(mockPost).toHaveBeenCalledWith('/users/me/2fa/setup')
    expect(result.data.recovery_codes).toEqual(['code1'])
  })

  it('get2faStatus calls GET /users/me/2fa/status (T4.2)', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { enabled: true } })
    const result = await accountApi.get2faStatus()
    expect(mockGet).toHaveBeenCalledWith('/users/me/2fa/status')
    expect(result.data.enabled).toBe(true)
  })

  it('verify2fa calls POST /users/me/2fa/verify', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { message: '2FA enabled' } })
    const result = await accountApi.verify2fa({ code: '123456' })
    expect(mockPost).toHaveBeenCalledWith('/users/me/2fa/verify', { code: '123456' })
    expect(result.data.message).toBe('2FA enabled')
  })

  it('auth2fa calls POST /auth/2fa', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { access_token: 'at', refresh_token: 'rt', token_type: 'bearer', expires_in: 3600, user_id: 'u1', tenant_id: 't1' } })
    const result = await accountApi.auth2fa({ challenge_token: 'ch', code: '123456' })
    expect(mockPost).toHaveBeenCalledWith('/auth/2fa', { challenge_token: 'ch', code: '123456' })
    expect(result.data.access_token).toBe('at')
  })

  it('disable2fa calls POST /users/me/2fa/disable', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { message: '2FA disabled' } })
    const result = await accountApi.disable2fa({ code: '123456', password: 'pw' })
    expect(mockPost).toHaveBeenCalledWith('/users/me/2fa/disable', { code: '123456', password: 'pw' })
    expect(result.data.message).toBe('2FA disabled')
  })

  it('uploadAvatar calls POST /users/me/avatar with FormData', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { avatar_url: 'https://example.com/av.jpg' } })
    const file = new File([''], 'avatar.jpg', { type: 'image/jpeg' })
    const result = await accountApi.uploadAvatar(file)
    expect(mockPost).toHaveBeenCalled()
    const callArgs = mockPost.mock.calls[0]
    expect(callArgs[0]).toBe('/users/me/avatar')
    expect(callArgs[1]).toBeInstanceOf(FormData)
    expect(callArgs[2]?.headers?.['Content-Type']).toBe('multipart/form-data')
    expect(result.data.avatar_url).toBe('https://example.com/av.jpg')
  })

  it('getLoginHistory calls GET /users/me/login-history', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { entries: [{ id: '1', success: true, provider: 'email', ip_address: null, failure_reason: null, attempted_at: '2024-01-01T00:00:00Z' }] } })
    const result = await accountApi.getLoginHistory()
    expect(mockGet).toHaveBeenCalledWith('/users/me/login-history')
    expect(result.data.entries).toHaveLength(1)
  })

  it('getPreferences calls GET /users/me/preferences', async () => {
    const mockGet = vi.mocked(apiClient.get)
    mockGet.mockResolvedValue({ data: { prefs: { theme: 'dark' } } })
    const result = await accountApi.getPreferences()
    expect(mockGet).toHaveBeenCalledWith('/users/me/preferences')
    expect(result.data.prefs).toEqual({ theme: 'dark' })
  })

  it('updatePreferences calls PUT /users/me/preferences', async () => {
    const mockPut = vi.mocked(apiClient.put)
    mockPut.mockResolvedValue({ data: { prefs: { theme: 'light' } } })
    const result = await accountApi.updatePreferences({ prefs: { theme: 'light' } })
    expect(mockPut).toHaveBeenCalledWith('/users/me/preferences', { prefs: { theme: 'light' } })
    expect(result.data.prefs).toEqual({ theme: 'light' })
  })

  it('linkEmail calls POST /auth/link-email', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { user_id: 'u1', message: 'Email linked' } })
    const result = await accountApi.linkEmail({ email: 'a@b.com', password: 'pw' })
    expect(mockPost).toHaveBeenCalledWith('/auth/link-email', { email: 'a@b.com', password: 'pw' })
    expect(result.data.user_id).toBe('u1')
  })

  it('exportData calls POST /auth/export-data', async () => {
    const mockPost = vi.mocked(apiClient.post)
    mockPost.mockResolvedValue({ data: { message: 'Export started', download_url: 'https://...' } })
    const result = await accountApi.exportData()
    expect(mockPost).toHaveBeenCalledWith('/auth/export-data')
    expect(result.data.download_url).toBe('https://...')
  })
})
