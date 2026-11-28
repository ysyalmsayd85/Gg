'use client'

import { useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore, type LoginResult } from '@/lib/stores/auth-store'
import { useApiError } from '@/lib/hooks/use-api-error'
import { ApiError, ErrorCode } from '@/lib/types/api'
import { API_BASE_URL, STORAGE_KEYS } from '@/lib/api/constants'
import { accountApi, type Setup2faResponse } from '@/lib/api/account'
import { authApi, type TelegramLoginPayload } from '@/lib/api/auth'
import { sanitizeRedirect } from '@/lib/utils/redirect'

function resolveRedirect(explicit?: string): string {
  if (explicit) return sanitizeRedirect(explicit)
  // T4.2: Google's round trip drops ?redirect= (redirect_uri must match the
  // registered origin exactly), so the target is persisted in sessionStorage.
  try {
    const stored = sessionStorage.getItem(STORAGE_KEYS.OAUTH_REDIRECT)
    if (stored) sessionStorage.removeItem(STORAGE_KEYS.OAUTH_REDIRECT)
    return sanitizeRedirect(stored)
  } catch {
    return '/'
  }
}

export function useAuth() {
  const router = useRouter()
  const { getErrorDisplay } = useApiError()
  const user = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const isInitialized = useAuthStore((s) => s.isInitialized)

  const [loginLoading, setLoginLoading] = useState(false)
  const [registerLoading, setRegisterLoading] = useState(false)
  const [verifyLoading, setVerifyLoading] = useState(false)
  const [resendLoading, setResendLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [loginError, setLoginError] = useState<string | undefined>()
  const [registerErrors, setRegisterErrors] = useState<
    Partial<Record<string, string>> | undefined
  >()
  const [verifyError, setVerifyError] = useState<string | undefined>()
  const [generalError, setGeneralError] = useState<string | undefined>()
  const [twoFaLoading, setTwoFaLoading] = useState(false)
  const [twoFaError, setTwoFaError] = useState<string | undefined>()
  const [twoFaChallenge, setTwoFaChallenge] = useState<LoginResult & { type: '2fa_challenge' } | null>(null)

  const login = useCallback(
    async (email: string, password: string, redirect?: string): Promise<LoginResult | null> => {
      setLoginLoading(true)
      setLoginError(undefined)
      try {
        const result = await useAuthStore.getState().login(email, password)
        if (result.type === '2fa_challenge') {
          setTwoFaChallenge(result)
        } else if (result.type === 'verification_required') {
          // Guide: redirect to email verification page
        } else {
          // T4.2: honor the validated ?redirect= target instead of always '/'
          router.push(resolveRedirect(redirect))
        }
        return result
      } catch (error) {
        if (error instanceof ApiError && error.code === ErrorCode.VERIFICATION_REQUIRED) {
          return { type: 'verification_required', email }
        }
        const display = getErrorDisplay(error)
        setLoginError(display.message)
        return null
      } finally {
        setLoginLoading(false)
      }
    },
    [router, getErrorDisplay],
  )

  const register = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      tenantName: string,
      language?: string,
    ): Promise<{ success: boolean; email?: string; emailVerified?: boolean }> => {
      setRegisterLoading(true)
      setRegisterErrors(undefined)
      try {
        const result = await useAuthStore.getState().register(name, email, password, tenantName, language)
        return { success: true, email, emailVerified: result.email_verified }
      } catch (error) {
        if (error instanceof ApiError && error.code === ErrorCode.VALIDATION_ERROR) {
          const fieldErrors = error.details?.field_errors as Record<string, string> | undefined
          if (fieldErrors) {
            setRegisterErrors(fieldErrors)
          } else {
            const msg = error.message.toLowerCase()
            const fieldMap: Partial<Record<string, string>> = {}
            if (msg.includes('email')) fieldMap.email = error.message
            else if (msg.includes('password')) fieldMap.password = error.message
            else if (msg.includes('name')) fieldMap.name = error.message
            else fieldMap.email = error.message
            setRegisterErrors(fieldMap)
          }
        } else if (error instanceof ApiError && error.code === ErrorCode.CONFLICT) {
          setRegisterErrors({ email: error.message })
        } else {
          const display = getErrorDisplay(error)
          setRegisterErrors({ email: display.message })
        }
        return { success: false }
      } finally {
        setRegisterLoading(false)
      }
    },
    [getErrorDisplay],
  )

  const verifyEmail = useCallback(
    async (email: string, code: string): Promise<boolean> => {
      setVerifyLoading(true)
      setVerifyError(undefined)
      try {
        await useAuthStore.getState().verifyEmail(email, code)
        return true
      } catch (error) {
        const display = getErrorDisplay(error)
        setVerifyError(display.message)
        return false
      } finally {
        setVerifyLoading(false)
      }
    },
    [getErrorDisplay],
  )

  const resendVerification = useCallback(
    async (email: string) => {
      setResendLoading(true)
      try {
        await useAuthStore.getState().resendVerification(email)
      } catch (error) {
        const display = getErrorDisplay(error)
        setGeneralError(display.message)
      } finally {
        setResendLoading(false)
      }
    },
    [getErrorDisplay],
  )

  const googleLogin = useCallback(
    async (idToken: string, redirect?: string) => {
      setGoogleLoading(true)
      try {
        await useAuthStore.getState().googleLogin(idToken)
        router.push(resolveRedirect(redirect))
      } catch (error) {
        const display = getErrorDisplay(error)
        console.error('[Auth:GoogleLogin]', {
          hasIdToken: !!idToken,
          error,
          apiBaseUrl: API_BASE_URL,
          display,
        })
        setGeneralError(display.message)
      } finally {
        setGoogleLoading(false)
      }
    },
    [router, getErrorDisplay],
  )

  const telegramLogin = useCallback(
    async (payload: TelegramLoginPayload, redirect?: string) => {
      try {
        await useAuthStore.getState().telegramLogin(payload)
        router.push(resolveRedirect(redirect))
      } catch (error) {
        const display = getErrorDisplay(error)
        setGeneralError(display.message)
      }
    },
    [router, getErrorDisplay],
  )

  const logout = useCallback(async () => {
    await useAuthStore.getState().logout()
    router.push('/auth')
  }, [router])

  const setup2fa = useCallback(async (): Promise<Setup2faResponse | null> => {
    setTwoFaLoading(true)
    setTwoFaError(undefined)
    try {
      const res = await accountApi.setup2fa()
      return res.data
    } catch (error) {
      const display = getErrorDisplay(error)
      setTwoFaError(display.message)
      return null
    } finally {
      setTwoFaLoading(false)
    }
  }, [getErrorDisplay])

  const verify2fa = useCallback(async (code: string): Promise<boolean> => {
    setTwoFaLoading(true)
    setTwoFaError(undefined)
    try {
      await accountApi.verify2fa({ code })
      return true
    } catch (error) {
      const display = getErrorDisplay(error)
      setTwoFaError(display.message)
      return false
    } finally {
      setTwoFaLoading(false)
    }
  }, [getErrorDisplay])

  const disable2fa = useCallback(async (code: string, password: string): Promise<boolean> => {
    setTwoFaLoading(true)
    setTwoFaError(undefined)
    try {
      await accountApi.disable2fa({ code, password })
      return true
    } catch (error) {
      const display = getErrorDisplay(error)
      setTwoFaError(display.message)
      return false
    } finally {
      setTwoFaLoading(false)
    }
  }, [getErrorDisplay])

  const challenge2faRef = useRef(twoFaChallenge)
  challenge2faRef.current = twoFaChallenge

  const challenge2fa = useCallback(async (code: string, redirect?: string): Promise<boolean> => {
    const challenge = challenge2faRef.current
    if (!challenge) return false
    setTwoFaLoading(true)
    setTwoFaError(undefined)
    try {
      const res = await accountApi.auth2fa({
        challenge_token: challenge.challenge.challenge_token,
        code,
      })
      const tokens = res.data
      useAuthStore.getState().setTokens(tokens)
      const userResponse = await authApi.getMe()
      useAuthStore.getState().setUser(userResponse.data)
      setTwoFaChallenge(null)
      // T4.2: honor the validated ?redirect= target after the challenge too
      router.push(resolveRedirect(redirect))
      return true
    } catch (error) {
      const display = getErrorDisplay(error)
      setTwoFaError(display.message)
      return false
    } finally {
      setTwoFaLoading(false)
    }
  }, [getErrorDisplay, router])

  return {
    user,
    isAuthenticated,
    isInitialized,
    loginLoading,
    registerLoading,
    verifyLoading,
    resendLoading,
    googleLoading,
    twoFaLoading,
    twoFaChallenge,
    loginError,
    registerErrors,
    verifyError,
    generalError,
    twoFaError,
    login,
    register,
    verifyEmail,
    resendVerification,
    googleLogin,
    telegramLogin,
    logout,
    setup2fa,
    verify2fa,
    disable2fa,
    challenge2fa,
    checkAuthState: () => useAuthStore.getState().checkAuthState(),
  }
}
