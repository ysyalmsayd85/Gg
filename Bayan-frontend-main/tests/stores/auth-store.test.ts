import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useAuthStore } from '@/lib/stores/auth-store'

vi.mock('@/lib/api/client', () => ({
  default: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  setTokens: vi.fn(),
  getAccessToken: vi.fn(),
  getRefreshToken: vi.fn(),
  clearTokens: vi.fn(),
  refreshTokens: vi.fn(),
  isAccessTokenValid: vi.fn(),
  hasStoredTokens: vi.fn(),
}))

vi.mock('@/lib/api/auth', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    verifyEmail: vi.fn(),
    resendVerification: vi.fn(),
    googleLogin: vi.fn(),
    telegramLogin: vi.fn(),
    logout: vi.fn(),
    getMe: vi.fn(),
  },
}))

vi.mock('@/lib/api/constants', () => ({
  STORAGE_KEYS: {
    USER: 'bayan_user',
    LANGUAGE: 'bayan_language',
    REFRESH_TOKEN: 'bayan_refresh_token',
    OAUTH_NONCE: 'bayan_oauth_nonce',
    OAUTH_REDIRECT: 'bayan_oauth_redirect',
  },
  TOKEN_STORE: {
    getRefresh: vi.fn(() => null),
    setRefresh: vi.fn(),
    removeRefresh: vi.fn(),
    getUser: vi.fn(() => null),
    setUser: vi.fn(),
    removeUser: vi.fn(),
  },
  isRefreshCookieEnabled: vi.fn(() => false),
}))

describe('auth-store', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    useAuthStore.setState({
      user: null, accessToken: null, refreshToken: null,
      tenantId: null, isAuthenticated: false, isInitialized: false,
    })
    delete (window as any).location
    window.location = { assign: vi.fn() } as any
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('login', () => {
    it('should login successfully with tokens', async () => {
      const { authApi } = await import('@/lib/api/auth')
      const mockTokens = { access_token: 'at', refresh_token: 'rt', tenant_id: 't1', user_id: 'u1' }
      vi.mocked(authApi.login).mockResolvedValue({ data: mockTokens } as any)
      vi.mocked(authApi.getMe).mockResolvedValue({ data: { id: '1', email: 'test@test.com' } } as any)

      const result = await useAuthStore.getState().login('test@test.com', 'password123')

      expect(result.type).toBe('tokens')
      expect(useAuthStore.getState().isAuthenticated).toBe(true)
      expect(useAuthStore.getState().accessToken).toBe('at')
      expect(useAuthStore.getState().refreshToken).toBe('rt')
      expect(authApi.getMe).toHaveBeenCalled()
    })

    it('should return 2fa challenge when required', async () => {
      const { authApi } = await import('@/lib/api/auth')
      vi.mocked(authApi.login).mockResolvedValue({
        data: { requires_2fa: true, challenge_token: 'token123', user_id: 'u1' },
      } as any)

      const result = await useAuthStore.getState().login('test@test.com', 'password123')

      expect(result.type).toBe('2fa_challenge')
      if (result.type === '2fa_challenge') {
        expect(result.challenge.challenge_token).toBe('token123')
        expect(result.challenge.requires_2fa).toBe(true)
      }
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
      expect(authApi.getMe).not.toHaveBeenCalled()
    })

    it('should handle login failure', async () => {
      const { authApi } = await import('@/lib/api/auth')
      vi.mocked(authApi.login).mockRejectedValue(new Error('Invalid credentials'))

      await expect(useAuthStore.getState().login('test@test.com', 'wrong')).rejects.toThrow('Invalid credentials')
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
    })
  })

  describe('logout', () => {
    it('should logout and clear tokens', async () => {
      const { authApi } = await import('@/lib/api/auth')
      vi.mocked(authApi.logout).mockResolvedValue(undefined)
      useAuthStore.setState({
        accessToken: 'at', refreshToken: 'rt', isAuthenticated: true,
        user: { id: '1', email: 'test@test.com' } as any,
      })

      await useAuthStore.getState().logout()

      expect(authApi.logout).toHaveBeenCalledWith('rt')
      expect(useAuthStore.getState().user).toBeNull()
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
      expect(useAuthStore.getState().accessToken).toBeNull()
    })

    it('should logout without API call when no refresh token', async () => {
      const { authApi } = await import('@/lib/api/auth')

      await useAuthStore.getState().logout()

      expect(authApi.logout).not.toHaveBeenCalled()
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
    })
  })

  describe('checkAuthState', () => {
    it('should restore session when stored tokens exist', async () => {
      const { hasStoredTokens, isAccessTokenValid, getAccessToken, getRefreshToken } = await import('@/lib/api/client')
      const { authApi } = await import('@/lib/api/auth')
      vi.mocked(hasStoredTokens).mockReturnValue(true)
      vi.mocked(isAccessTokenValid).mockReturnValue(true)
      vi.mocked(getAccessToken).mockReturnValue('mock-token')
      vi.mocked(getRefreshToken).mockReturnValue('mock-refresh')

      vi.mocked(authApi.getMe).mockResolvedValue({ data: { id: '1', email: 'test@test.com', name: 'Test User' } } as any)

      await useAuthStore.getState().checkAuthState()

      expect(useAuthStore.getState().isInitialized).toBe(true)
      expect(useAuthStore.getState().isAuthenticated).toBe(true)
      expect(useAuthStore.getState().accessToken).toBe('mock-token')
      expect(useAuthStore.getState().refreshToken).toBe('mock-refresh')
    })

    it('should remain unauthenticated when no stored tokens', async () => {
      const { hasStoredTokens } = await import('@/lib/api/client')
      vi.mocked(hasStoredTokens).mockReturnValue(false)

      await useAuthStore.getState().checkAuthState()

      expect(useAuthStore.getState().user).toBeNull()
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
      expect(useAuthStore.getState().isInitialized).toBe(true)
    })

    it('R7/T4.1: cookie mode always attempts silent refresh even with no JS-stored token', async () => {
      const constants = await import('@/lib/api/constants')
      const { hasStoredTokens, isAccessTokenValid, getAccessToken, getRefreshToken, refreshTokens } = await import('@/lib/api/client')
      const { authApi } = await import('@/lib/api/auth')

      vi.mocked(constants.isRefreshCookieEnabled).mockReturnValue(true)
      vi.mocked(hasStoredTokens).mockReturnValue(false)
      vi.mocked(isAccessTokenValid).mockReturnValue(false)
      vi.mocked(getAccessToken).mockReturnValue('')
      vi.mocked(getRefreshToken).mockReturnValue(null)
      vi.mocked(refreshTokens).mockResolvedValue('fresh-at')
      vi.mocked(authApi.getMe).mockResolvedValue({ data: { id: '1', email: 'test@test.com' } } as any)

      await useAuthStore.getState().checkAuthState()

      expect(refreshTokens).toHaveBeenCalled()
      expect(useAuthStore.getState().isAuthenticated).toBe(true)
      expect(useAuthStore.getState().accessToken).toBe('fresh-at')
    })

    it('R7/T4.1: cookie mode stays logged out when silent refresh fails', async () => {
      const constants = await import('@/lib/api/constants')
      const { hasStoredTokens, refreshTokens } = await import('@/lib/api/client')

      vi.mocked(constants.isRefreshCookieEnabled).mockReturnValue(true)
      vi.mocked(hasStoredTokens).mockReturnValue(false)
      vi.mocked(refreshTokens).mockRejectedValue(new Error('401'))

      await useAuthStore.getState().checkAuthState()

      expect(refreshTokens).toHaveBeenCalled()
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
      expect(useAuthStore.getState().isInitialized).toBe(true)
    })

    it('R4-05: a refresh rejected by a lost rotation race does not sign the user out', async () => {
      const { hasStoredTokens, isAccessTokenValid, getAccessToken, getRefreshToken, refreshTokens, clearTokens } =
        await import('@/lib/api/client')
      const { authApi } = await import('@/lib/api/auth')

      vi.mocked(hasStoredTokens).mockReturnValue(false)
      // Mount-time restore raced the 401-retry path: our refresh lost the
      // rotation race and was rejected, but the winning refresh handed us a
      // valid access token before that happened.
      vi.mocked(refreshTokens).mockRejectedValue(new Error('401 TOKEN_INVALID'))
      vi.mocked(isAccessTokenValid).mockReturnValue(true)
      vi.mocked(getAccessToken).mockReturnValue('rotated-at')
      vi.mocked(getRefreshToken).mockReturnValue('rotated-ref')
      vi.mocked(authApi.getMe).mockResolvedValue({ data: { id: '1', email: 'test@test.com' } as any })

      await useAuthStore.getState().checkAuthState()

      expect(clearTokens).not.toHaveBeenCalled()
      expect(useAuthStore.getState().isAuthenticated).toBe(true)
      expect(useAuthStore.getState().accessToken).toBe('rotated-at')
      expect(useAuthStore.getState().refreshToken).toBe('rotated-ref')
      expect(useAuthStore.getState().isInitialized).toBe(true)
    })
  })

  describe('logout (T4.1 cookie mode)', () => {
    it('revokes the server session even without a JS refresh token', async () => {
      const constants = await import('@/lib/api/constants')
      const { authApi } = await import('@/lib/api/auth')

      vi.mocked(constants.isRefreshCookieEnabled).mockReturnValue(true)
      vi.mocked(authApi.logout).mockResolvedValue({ data: { was_revoked: true } } as any)

      await useAuthStore.getState().logout()

      expect(authApi.logout).toHaveBeenCalledWith(undefined)
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
    })
  })
})
