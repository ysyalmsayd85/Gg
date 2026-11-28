'use client'

import { create } from 'zustand'
import { TOKEN_STORE, isRefreshCookieEnabled } from '@/lib/api/constants'
import { authApi, type Login2faChallenge } from '@/lib/api/auth'
import { refreshTokens, isAccessTokenValid, hasStoredTokens, clearTokens, setTokens as setClientTokens, getAccessToken, getRefreshToken } from '@/lib/api/client'
import { destroyWebSocket } from '@/lib/api/websocket'
import { ApiError, type UserOut, type TokenOut, ErrorCode } from '@/lib/types/api'

export type LoginResult =
  | { type: 'tokens'; tokens: TokenOut }
  | { type: '2fa_challenge'; challenge: Login2faChallenge }
  | { type: 'verification_required'; email: string }

interface AuthState {
  user: UserOut | null
  accessToken: string | null
  refreshToken: string | null
  tenantId: string | null
  isAuthenticated: boolean
  isInitialized: boolean

  setTokens: (tokens: TokenOut) => void
  setUser: (user: UserOut) => void
  login: (email: string, password: string) => Promise<LoginResult>
  register: (name: string, email: string, password: string, tenantName: string, language?: string) => Promise<{ user_id: string; tenant_id: string; email_verified: boolean }>
  verifyEmail: (email: string, code: string) => Promise<void>
  resendVerification: (email: string) => Promise<void>
  googleLogin: (idToken: string) => Promise<void>
  telegramLogin: (payload: { auth_data: { id: string; first_name: string; hash: string; auth_date: string }; ip_address?: string }) => Promise<void>
  logout: () => Promise<void>
  checkAuthState: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  tenantId: null,
  isAuthenticated: false,
  isInitialized: false,

setTokens: (tokens: TokenOut) => {
      // C-008: Tokens are stored in memory by client.ts, not localStorage
      // V-001 (5.6): in httpOnly-cookie mode no refresh-token material is kept
      // in the store either — it lives in the httpOnly bayan_refresh cookie.
      const cookieMode = isRefreshCookieEnabled()
      setClientTokens(tokens.access_token, cookieMode ? null : tokens.refresh_token)
      set({
        accessToken: tokens.access_token,
        refreshToken: cookieMode ? null : tokens.refresh_token,
        tenantId: tokens.tenant_id,
        isAuthenticated: true,
      })
    },

  setUser: (user: UserOut) => {
    TOKEN_STORE.setUser(user)
    set({ user })
  },

  login: async (email: string, password: string): Promise<LoginResult> => {
    const response = await authApi.login({ email, password })
    const data = response.data

    if ('requires_2fa' in data && data.requires_2fa && data.challenge_token) {
      return { type: '2fa_challenge', challenge: data as unknown as Login2faChallenge }
    }

    // F-001 (5.6.2): the backend answers bad credentials with HTTP 200 and a
    // neutral body ({ requires_2fa: false, challenge_token: '' }) so attackers
    // cannot tell accounts apart. Detect that shape and surface a login error
    // instead of treating it as a (token-less) successful login.
    if ('requires_2fa' in data && !data.requires_2fa) {
      throw new ApiError(ErrorCode.INVALID_INPUT, 401, 'Invalid email or password')
    }

    const tokens = data as TokenOut
    get().setTokens(tokens)
    try {
      const userResponse = await authApi.getMe()
      get().setUser(userResponse.data)
    } catch {
      // User profile fetch failed, but tokens are valid — proceed with login.
    }
    return { type: 'tokens', tokens }
  },

  register: async (name: string, email: string, password: string, tenantName: string, language?: string) => {
    const response = await authApi.register({
      name,
      email,
      password,
      tenant_name: tenantName,
      language,
    })
    return {
      user_id: response.data.user_id,
      tenant_id: response.data.tenant_id,
      email_verified: response.data.email_verified ?? false,
    }
  },

  verifyEmail: async (email: string, code: string) => {
    await authApi.verifyEmail({ email, code })
  },

  resendVerification: async (email: string) => {
    await authApi.resendVerification({ email })
  },

  googleLogin: async (idToken: string) => {
    const response = await authApi.googleLogin({ id_token: idToken })
    const tokens = response.data
    get().setTokens(tokens)
    try {
      const userResponse = await authApi.getMe()
      get().setUser(userResponse.data)
    } catch {
      // User profile fetch failed, but tokens are valid — proceed with login.
    }
  },

  telegramLogin: async (payload) => {
    const response = await authApi.telegramLogin(payload)
    const tokens = response.data
    get().setTokens(tokens)
    try {
      const userResponse = await authApi.getMe()
      get().setUser(userResponse.data)
    } catch {
      // User profile fetch failed, but tokens are valid — proceed with login.
    }
  },

  logout: async () => {
    const refreshToken = get().refreshToken
    try {
      // T4.1: in cookie mode there is no refresh token in JS, but the backend
      // must still revoke/clear the httpOnly cookie.
      if (refreshToken || isRefreshCookieEnabled()) {
        await authApi.logout(refreshToken ?? undefined)
      }
    } catch {
      // even if the API call fails, clear local state
    }
    clearTokens()
    destroyWebSocket()
    TOKEN_STORE.removeUser()
    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
    })
  },

  // 2.2.3: Validate the session WITHOUT unconditionally rotating the refresh token.
  // - If access token is still valid → mark authenticated (no refresh call).
  // - If access token is expired/absent → do a SINGLE refresh via the shared path.
  // - On failure → clear everything.
  checkAuthState: async () => {
    try {
      // First check in-memory tokens (client.ts module-level vars)
      if (!hasStoredTokens()) {
        // H-005: Restore refresh token from sessionStorage (not localStorage).
        // No tokens are persisted across browser restarts — on a fresh tab the
        // user must re-authenticate, which limits XSS exposure to the session.
        const persistedRefresh = TOKEN_STORE.getRefresh()

        // T4.1 / R7: in refresh-cookie mode the token lives in an httpOnly
        // cookie JS cannot read and there is no JS-session marker anymore.
        // Do NOT treat the tab as logged out — the silent refresh attempt is
        // itself the session check. Only the legacy body-transport mode needs
        // a JS refresh token to restore, so it simply stays logged out here.
        if (!persistedRefresh && !isRefreshCookieEnabled()) {
          // No tokens anywhere — user is not authenticated
          return
        }

        // Load the persisted refresh token into memory so refreshTokens() can use it
        setClientTokens('', persistedRefresh ?? '')
      }

      // Read from client.ts in-memory tokens (the single source of truth),
      // NOT from Zustand which may be stale after an interceptor-issued refresh.
      const currentAccessToken = getAccessToken()
      const currentRefreshToken = getRefreshToken()

      // Only fail if refresh token is missing (access token may be '' on restoration)
      if (!currentRefreshToken && !isRefreshCookieEnabled()) {
        return
      }

      // Sync Zustand store with current in-memory tokens
      // C-010: Only mark authenticated if we have a valid access token,
      // not when it's empty (restored from sessionStorage) — prevents
      // components from making API calls without a valid token.
      set({
        accessToken: currentAccessToken,
        refreshToken: currentRefreshToken,
        isAuthenticated: !!currentAccessToken,
      })

      // C-008: Restore cached user from localStorage (user data only, not tokens)
      const storedUser = TOKEN_STORE.getUser<UserOut>()
      if (storedUser) {
        set({ user: storedUser })
      }

      // If the access token is still valid, we're done — no refresh needed.
      if (isAccessTokenValid()) {
        return
      }

      // Access token expired (or absent) — do a SINGLE refresh via the shared path.
      const newAccessToken = await refreshTokens()

      // refreshTokens() updated in-memory; now sync the store
      // C-010: Mark authenticated now — was set to false when access token was empty
      // (restored from sessionStorage), but we've successfully obtained a new one.
      const newRefreshToken = getRefreshToken()
      set({
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        isAuthenticated: true,
      })

      // Fetch fresh user data
      try {
        const userResponse = await authApi.getMe()
        get().setUser(userResponse.data)
      } catch {
        // user fetch failed but tokens are valid
      }
    } catch {
      // R4-05: this rejection is not necessarily a dead session. A refresh
      // fails with TOKEN_INVALID when a *concurrent* refresh already rotated
      // the refresh token, and mount-time restore races the 401-retry path all
      // the time. Signing the user out on any rejection is what bounced the
      // reader to /auth on a production build. If we now hold a valid access
      // token, the rotation won and the session is alive — keep it.
      if (isAccessTokenValid()) {
        set({
          accessToken: getAccessToken(),
          refreshToken: getRefreshToken(),
          isAuthenticated: true,
        })
        try {
          const userResponse = await authApi.getMe()
          get().setUser(userResponse.data)
        } catch {
          // user fetch failed but tokens are valid
        }
        return
      }
      // Token invalid or expired — clear in-memory state.
      clearTokens()
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
      })
    } finally {
      set({ isInitialized: true })
    }
  },
}))
