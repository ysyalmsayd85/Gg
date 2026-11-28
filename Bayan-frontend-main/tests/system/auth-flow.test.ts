import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { useAuthStore } from '@/lib/stores/auth-store'
import { authApi } from '@/lib/api/auth'
import { ApiError, ErrorCode } from '@/lib/types/api'
import { refreshTokens, isAccessTokenValid, hasStoredTokens } from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  apiClient: { post: vi.fn(), get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  refreshTokens: vi.fn(),
  isAccessTokenValid: vi.fn(),
  hasStoredTokens: vi.fn(),
  clearTokens: vi.fn(),
  setTokens: vi.fn(),
  getAccessToken: vi.fn(() => 'access-test-1'),
  getRefreshToken: vi.fn(() => 'refresh-test-1'),
}))

vi.mock('@/lib/api/auth', () => ({
  authApi: {
    register: vi.fn(),
    login: vi.fn(),
    verifyEmail: vi.fn(),
    resendVerification: vi.fn(),
    googleLogin: vi.fn(),
    telegramLogin: vi.fn(),
    logout: vi.fn(),
    refresh: vi.fn(),
    getMe: vi.fn(),
  },
}))

const mockTokens = {
  access_token: 'access-test-1',
  refresh_token: 'refresh-test-1',
  token_type: 'bearer' as const,
  expires_in: 3600,
  user_id: 'u1',
  tenant_id: 't1',
  is_new_user: false,
}

const mockUser = {
  id: 'u1',
  email: 'user@test.com',
  display_name: 'Test User',
  avatar_url: '',
  language: 'ar',
  status: 'active',
  tenant_id: 't1',
}

const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value }),
    removeItem: vi.fn((key: string) => { delete store[key] }),
    clear: vi.fn(() => { store = {} }),
    get length() { return Object.keys(store).length },
    key: vi.fn((i: number) => Object.keys(store)[i] ?? null),
  }
})()

Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock })

function resetStores() {
  useAuthStore.setState({ user: null, accessToken: null, refreshToken: null, tenantId: null, isAuthenticated: false, isInitialized: false })
}

describe('Auth Flow', () => {
  beforeEach(() => {
    localStorageMock.clear()
    vi.clearAllMocks()
    resetStores()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Registration & Authentication', () => {
    it('registers with email', async () => {
      vi.mocked(authApi.register).mockResolvedValue({ data: { user_id: 'u1', tenant_id: 't1', email_verified: true, message: 'تم التسجيل' } } as any)
      const result = await useAuthStore.getState().register('Test User', 'user@test.com', 'Password123!', 'MyTenant')
      expect(authApi.register).toHaveBeenCalledWith({ name: 'Test User', email: 'user@test.com', password: 'Password123!', tenant_name: 'MyTenant' })
      expect(result).toEqual({ user_id: 'u1', tenant_id: 't1', email_verified: true })
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
    })

    it('verifies email', async () => {
      vi.mocked(authApi.verifyEmail).mockResolvedValue({ data: { verified: true, user_id: 'u1' } } as any)
      await useAuthStore.getState().verifyEmail('user@test.com', '123456')
      expect(authApi.verifyEmail).toHaveBeenCalledWith({ email: 'user@test.com', code: '123456' })
    })

    it('resends verification email', async () => {
      vi.mocked(authApi.resendVerification).mockResolvedValue({ data: { message: 'sent' } } as any)
      await useAuthStore.getState().resendVerification('user@test.com')
      expect(authApi.resendVerification).toHaveBeenCalledWith({ email: 'user@test.com' })
    })

    it('logs in with email & password', async () => {
      vi.mocked(authApi.login).mockResolvedValue({ data: mockTokens } as any)
      vi.mocked(authApi.getMe).mockResolvedValue({ data: mockUser } as any)
      await useAuthStore.getState().login('user@test.com', 'Password123!')
      const state = useAuthStore.getState()
      expect(state.isAuthenticated).toBe(true)
      expect(state.accessToken).toBe('access-test-1')
      expect(state.user?.email).toBe('user@test.com')
    })

    it('skips refresh when access token is still valid on reload', async () => {
      useAuthStore.setState({ accessToken: 'persisted-at', refreshToken: 'persisted-rt', user: mockUser as any })
      vi.mocked(hasStoredTokens).mockReturnValue(true)
      vi.mocked(isAccessTokenValid).mockReturnValue(true)
      await useAuthStore.getState().checkAuthState()
      const state = useAuthStore.getState()
      expect(state.isInitialized).toBe(true)
      expect(state.isAuthenticated).toBe(true)
      expect(refreshTokens).not.toHaveBeenCalled()
    })

    it('handles wrong password error', async () => {
      vi.mocked(authApi.login).mockRejectedValue(new ApiError(ErrorCode.INVALID_INPUT, 400, 'Invalid email or password'))
      await expect(useAuthStore.getState().login('user@test.com', 'wrong')).rejects.toThrow()
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
    })

    it('handles verification required error', async () => {
      vi.mocked(authApi.login).mockRejectedValue(new ApiError(ErrorCode.VERIFICATION_REQUIRED, 401, 'Email not verified'))
      await expect(useAuthStore.getState().login('user@test.com', 'Password123!')).rejects.toThrow(ApiError)
    })

    it('handles rate limited on login', async () => {
      vi.mocked(authApi.login).mockRejectedValue(new ApiError(ErrorCode.RATE_LIMITED, 429, 'Too many requests'))
      await expect(useAuthStore.getState().login('user@test.com', 'Password123!')).rejects.toThrow()
    })
  })

  describe('Social Login', () => {
    it('logs in with Google', async () => {
      vi.mocked(authApi.googleLogin).mockResolvedValue({ data: mockTokens } as any)
      vi.mocked(authApi.getMe).mockResolvedValue({ data: mockUser } as any)
      await useAuthStore.getState().googleLogin('google-id-token')
      expect(authApi.googleLogin).toHaveBeenCalledWith({ id_token: 'google-id-token' })
      expect(useAuthStore.getState().isAuthenticated).toBe(true)
    })

    it('logs in with Telegram', async () => {
      vi.mocked(authApi.telegramLogin).mockResolvedValue({ data: mockTokens } as any)
      vi.mocked(authApi.getMe).mockResolvedValue({ data: mockUser } as any)
      const payload = { auth_data: { id: '12345', first_name: 'TelegramUser', auth_date: '1000000', hash: 'abc123hash' } }
      await useAuthStore.getState().telegramLogin(payload)
      expect(authApi.telegramLogin).toHaveBeenCalledWith(payload)
      expect(useAuthStore.getState().isAuthenticated).toBe(true)
    })

    it('handles Google login failure', async () => {
      vi.mocked(authApi.googleLogin).mockRejectedValue(new ApiError(ErrorCode.UNAUTHENTICATED, 401, 'Invalid token'))
      await expect(useAuthStore.getState().googleLogin('bad-token')).rejects.toThrow()
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
    })
  })

  describe('Logout & Session Cleanup', () => {
    it('clears state on logout', async () => {
      vi.mocked(authApi.logout).mockResolvedValue({ data: { was_revoked: true } } as any)
      useAuthStore.getState().setTokens(mockTokens)
      useAuthStore.getState().setUser(mockUser)
      expect(useAuthStore.getState().isAuthenticated).toBe(true)
      await useAuthStore.getState().logout()
      const state = useAuthStore.getState()
      expect(state.isAuthenticated).toBe(false)
      expect(state.user).toBeNull()
      expect(state.accessToken).toBeNull()
      expect(state.refreshToken).toBeNull()
    })

    it('clears state even without refresh token', async () => {
      vi.mocked(authApi.logout).mockResolvedValue({ data: { was_revoked: true } } as any)
      await useAuthStore.getState().logout()
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
      // T4.1 §2.1: in refresh-cookie mode (the default) logout still calls the
      // API so the backend can revoke/clear the httpOnly cookie, even though
      // JS holds no refresh token to send.
      expect(authApi.logout).toHaveBeenCalledWith(undefined)
    })

    it('supports re-login after logout', async () => {
      vi.mocked(authApi.login).mockResolvedValue({ data: mockTokens } as any)
      vi.mocked(authApi.getMe).mockResolvedValue({ data: mockUser } as any)
      await useAuthStore.getState().login('user@test.com', 'Password123!')
      expect(useAuthStore.getState().isAuthenticated).toBe(true)
      await useAuthStore.getState().logout()
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
      vi.mocked(authApi.login).mockResolvedValue({ data: { ...mockTokens, access_token: 'new-access' } } as any)
      await useAuthStore.getState().login('user@test.com', 'Password123!')
      expect(useAuthStore.getState().isAuthenticated).toBe(true)
      expect(useAuthStore.getState().accessToken).toBe('new-access')
    })
  })
})
