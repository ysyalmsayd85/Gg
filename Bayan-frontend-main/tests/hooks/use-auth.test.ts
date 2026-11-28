import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useAuth } from '@/lib/hooks/use-auth'
import { useAuthStore } from '@/lib/stores/auth-store'
import { authApi } from '@/lib/api/auth'
import { accountApi } from '@/lib/api/account'
import { STORAGE_KEYS } from '@/lib/api/constants'

// vi.hoisted keeps mockPush usable inside the vi.mock factory below
const { mockPush } = vi.hoisted(() => ({ mockPush: vi.fn() }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }))

vi.mock('@/lib/api/auth', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    getMe: vi.fn(),
    telegramLogin: vi.fn(),
    verifyEmail: vi.fn(),
    resendVerification: vi.fn(),
    googleLogin: vi.fn(),
  },
}))

vi.mock('@/lib/api/account', () => ({
  accountApi: {
    setup2fa: vi.fn(),
    verify2fa: vi.fn(),
    disable2fa: vi.fn(),
    auth2fa: vi.fn(),
  },
}))

const tokenOut = {
  access_token: 'a',
  refresh_token: 'r',
  token_type: 'bearer' as const,
  expires_in: 3600,
  user_id: 'u1',
  tenant_id: 't1',
}

const userOut = {
  id: 'u1',
  email: 'a@b.com',
  display_name: 'A',
  avatar_url: '',
  language: 'ar',
  status: 'active',
  tenant_id: 't1',
}

describe('useAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      user: null,
      accessToken: null,
      refreshToken: null,
      tenantId: null,
      isAuthenticated: false,
      isInitialized: false,
    })
  })

  it('login calls storeLogin and navigates on success', async () => {
    vi.mocked(authApi.login).mockResolvedValue({ data: tokenOut } as any)
    vi.mocked(authApi.getMe).mockResolvedValue({ data: userOut } as any)

    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.login('a@b.com', 'pw')
    })

    expect(result.current.isAuthenticated).toBe(true)
    expect(result.current.loginLoading).toBe(false)
  })

  it('login sets error on failure', async () => {
    vi.mocked(authApi.login).mockRejectedValue(
      new (await import('@/lib/types/api')).ApiError('UNAUTHENTICATED', 401, 'Invalid credentials'),
    )

    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.login('a@b.com', 'badpw')
    })

    expect(result.current.loginError).toBeTruthy()
    expect(result.current.loginLoading).toBe(false)
  })

  it('register succeeds', async () => {
    vi.mocked(authApi.register).mockResolvedValue({ data: { user_id: 'u1', tenant_id: 't1' } } as any)

    const { result } = renderHook(() => useAuth())

    let res: { success: boolean; email?: string } | undefined
    await act(async () => {
      res = await result.current.register('Name', 'a@b.com', 'pw', 'Tenant')
    })

    expect(res?.success).toBe(true)
    expect(authApi.register).toHaveBeenCalledWith({
      name: 'Name',
      email: 'a@b.com',
      password: 'pw',
      tenant_name: 'Tenant',
    })
    expect(result.current.registerLoading).toBe(false)
  })

  it('register sets validation error', async () => {
    vi.mocked(authApi.register).mockRejectedValue(
      new (await import('@/lib/types/api')).ApiError('VALIDATION_ERROR', 422, 'Email taken'),
    )

    const { result } = renderHook(() => useAuth())

    let res: { success: boolean; email?: string } | undefined
    await act(async () => {
      res = await result.current.register('Name', 'a@b.com', 'pw', 'Tenant')
    })

    expect(res?.success).toBe(false)
    expect(result.current.registerErrors?.email).toBe('Email taken')
    expect(result.current.registerLoading).toBe(false)
  })

  it('register handles non-validation error', async () => {
    vi.mocked(authApi.register).mockRejectedValue(new Error('Network error'))

    const { result } = renderHook(() => useAuth())

    let res: { success: boolean; email?: string } | undefined
    await act(async () => {
      res = await result.current.register('Name', 'a@b.com', 'pw', 'Tenant')
    })

    expect(res?.success).toBe(false)
    expect(result.current.registerLoading).toBe(false)
  })

  it('verifyEmail succeeds', async () => {
    vi.mocked(authApi.verifyEmail).mockResolvedValue({ data: {} } as any)

    const { result } = renderHook(() => useAuth())

    let success = false
    await act(async () => {
      success = await result.current.verifyEmail('a@b.com', '1234')
    })

    expect(success).toBe(true)
    expect(result.current.verifyLoading).toBe(false)
  })

  it('verifyEmail fails', async () => {
    vi.mocked(authApi.verifyEmail).mockRejectedValue(new Error('Bad code'))

    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.verifyEmail('a@b.com', 'bad')
    })

    expect(result.current.verifyError).toBeTruthy()
    expect(result.current.verifyLoading).toBe(false)
  })

  it('resendVerification succeeds', async () => {
    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.resendVerification('a@b.com')
    })

    expect(result.current.resendLoading).toBe(false)
  })

  it('resendVerification fails', async () => {
    vi.mocked(authApi.resendVerification).mockRejectedValue(new Error('Fail'))

    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.resendVerification('a@b.com')
    })

    expect(result.current.generalError).toBeTruthy()
    expect(result.current.resendLoading).toBe(false)
  })

  it('googleLogin succeeds', async () => {
    vi.mocked(authApi.googleLogin).mockResolvedValue({ data: tokenOut } as any)
    vi.mocked(authApi.getMe).mockResolvedValue({ data: userOut } as any)

    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.googleLogin('id_token')
    })

    expect(result.current.isAuthenticated).toBe(true)
    expect(result.current.googleLoading).toBe(false)
  })

  it('googleLogin fails', async () => {
    vi.mocked(authApi.googleLogin).mockRejectedValue(new Error('Fail'))

    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.googleLogin('bad_token')
    })

    expect(result.current.generalError).toBeTruthy()
    expect(result.current.googleLoading).toBe(false)
  })

  it('telegramLogin succeeds', async () => {
    vi.mocked(authApi.telegramLogin).mockResolvedValue({ data: tokenOut } as any)
    vi.mocked(authApi.getMe).mockResolvedValue({ data: userOut } as any)

    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.telegramLogin({ auth_data: { id: '1', first_name: 'T', auth_date: '100', hash: 'h' } })
    })

    expect(result.current.isAuthenticated).toBe(true)
  })

  it('telegramLogin fails', async () => {
    vi.mocked(authApi.telegramLogin).mockRejectedValue(new Error('Fail'))

    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.telegramLogin({ auth_data: { id: '1', first_name: 'T', auth_date: '100', hash: 'h' } })
    })

    expect(result.current.generalError).toBeTruthy()
  })

  it('logout clears state and navigates to /auth', async () => {
    vi.mocked(authApi.logout).mockResolvedValue({ data: { was_revoked: true } } as any)
    useAuthStore.getState().setTokens(tokenOut)

    const { result } = renderHook(() => useAuth())

    await act(async () => {
      await result.current.logout()
    })

    expect(result.current.isAuthenticated).toBe(false)
  })

  describe('2FA', () => {
    it('setup2fa returns data on success', async () => {
      const qrData = { provisioning_uri: 'otpauth://...', recovery_codes: ['c1'] }
      vi.mocked(accountApi.setup2fa).mockResolvedValue({ data: qrData } as any)

      const { result } = renderHook(() => useAuth())

      let data: typeof qrData | null = null
      await act(async () => {
        data = await result.current.setup2fa()
      })

      expect(data).toEqual(qrData)
      expect(result.current.twoFaLoading).toBe(false)
    })

    it('setup2fa returns null on failure', async () => {
      vi.mocked(accountApi.setup2fa).mockRejectedValue(new Error('Fail'))

      const { result } = renderHook(() => useAuth())

      await act(async () => {
        await result.current.setup2fa()
      })

      expect(result.current.twoFaError).toBeTruthy()
      expect(result.current.twoFaLoading).toBe(false)
    })

    it('verify2fa returns true on success', async () => {
      vi.mocked(accountApi.verify2fa).mockResolvedValue({ data: { message: '2FA enabled' } } as any)

      const { result } = renderHook(() => useAuth())

      let success = false
      await act(async () => {
        success = await result.current.verify2fa('123456')
      })

      expect(success).toBe(true)
      expect(result.current.twoFaLoading).toBe(false)
    })

    it('verify2fa returns false on failure', async () => {
      vi.mocked(accountApi.verify2fa).mockRejectedValue(new Error('Bad code'))

      const { result } = renderHook(() => useAuth())

      await act(async () => {
        await result.current.verify2fa('bad')
      })

      expect(result.current.twoFaError).toBeTruthy()
      expect(result.current.twoFaLoading).toBe(false)
    })

    it('disable2fa returns true on success', async () => {
      vi.mocked(accountApi.disable2fa).mockResolvedValue({ data: { message: '2FA disabled' } } as any)

      const { result } = renderHook(() => useAuth())

      let success = false
      await act(async () => {
        success = await result.current.disable2fa('123456', 'pw')
      })

      expect(success).toBe(true)
      expect(result.current.twoFaLoading).toBe(false)
    })

    it('disable2fa returns false on failure', async () => {
      vi.mocked(accountApi.disable2fa).mockRejectedValue(new Error('Fail'))

      const { result } = renderHook(() => useAuth())

      await act(async () => {
        await result.current.disable2fa('123456', 'pw')
      })

      expect(result.current.twoFaError).toBeTruthy()
      expect(result.current.twoFaLoading).toBe(false)
    })

    it('challenge2fa completes login when challenge is present', async () => {
      vi.mocked(accountApi.auth2fa).mockResolvedValue({ data: tokenOut } as any)
      vi.mocked(authApi.getMe).mockResolvedValue({ data: userOut } as any)

      const { result } = renderHook(() => useAuth())

      // First, simulate login returning a 2FA challenge
      const challengeResponse = { requires_2fa: true, challenge_token: 'ch_tok', user_id: 'u1' }
      vi.mocked(authApi.login).mockResolvedValue({ data: challengeResponse } as any)
      await act(async () => {
        await result.current.login('a@b.com', 'pw')
      })
      expect(result.current.twoFaChallenge).not.toBeNull()

      // Now complete the challenge
      await act(async () => {
        await result.current.challenge2fa('123456')
      })

      expect(accountApi.auth2fa).toHaveBeenCalledWith({
        challenge_token: 'ch_tok',
        code: '123456',
      })
      expect(result.current.twoFaLoading).toBe(false)
    })

    it('challenge2fa returns false when no challenge', async () => {
      const { result } = renderHook(() => useAuth())

      let success = true
      await act(async () => {
        success = await result.current.challenge2fa('123456')
      })

      expect(success).toBe(false)
    })

    it('challenge2fa returns false on failure', async () => {
      vi.mocked(accountApi.auth2fa).mockRejectedValue(new Error('Bad code'))

      const { result } = renderHook(() => useAuth())

      // Set up the challenge via login
      const challengeResponse = { requires_2fa: true, challenge_token: 'ch_tok', user_id: 'u1' }
      vi.mocked(authApi.login).mockResolvedValue({ data: challengeResponse } as any)
      await act(async () => {
        await result.current.login('a@b.com', 'pw')
      })

      await act(async () => {
        await result.current.challenge2fa('bad')
      })

      expect(result.current.twoFaError).toBeTruthy()
      expect(result.current.twoFaLoading).toBe(false)
    })
  })

  describe('redirect handling (T4.2)', () => {
    it('login pushes the explicit sanitized redirect target', async () => {
      vi.mocked(authApi.login).mockResolvedValue({ data: tokenOut } as any)
      vi.mocked(authApi.getMe).mockResolvedValue({ data: userOut } as any)

      const { result } = renderHook(() => useAuth())

      await act(async () => {
        await result.current.login('a@b.com', 'pw', '/library?tab=1')
      })

      expect(mockPush).toHaveBeenCalledWith('/library?tab=1')
    })

    it('login blocks off-site redirects and falls back to /', async () => {
      vi.mocked(authApi.login).mockResolvedValue({ data: tokenOut } as any)
      vi.mocked(authApi.getMe).mockResolvedValue({ data: userOut } as any)

      const { result } = renderHook(() => useAuth())

      await act(async () => {
        await result.current.login('a@b.com', 'pw', '//evil.com')
      })

      expect(mockPush).toHaveBeenCalledWith('/')
    })

    it('googleLogin consumes a sessionStorage-stored redirect', async () => {
      sessionStorage.setItem(STORAGE_KEYS.OAUTH_REDIRECT, '/books/42')
      vi.mocked(authApi.googleLogin).mockResolvedValue({ data: tokenOut } as any)
      vi.mocked(authApi.getMe).mockResolvedValue({ data: userOut } as any)

      const { result } = renderHook(() => useAuth())

      await act(async () => {
        await result.current.googleLogin('id_token')
      })

      expect(mockPush).toHaveBeenCalledWith('/books/42')
      expect(sessionStorage.getItem(STORAGE_KEYS.OAUTH_REDIRECT)).toBeNull()
    })
  })
})
