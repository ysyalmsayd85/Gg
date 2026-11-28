import apiClient from './client'
import { isRefreshCookieEnabled } from './constants'
import type { TokenOut, UserOut } from '@/lib/types/api'

export interface RegisterPayload {
  email: string
  password: string
  name: string
  tenant_name: string
  language?: string
}

export interface RegisterResponse {
  user_id: string
  tenant_id: string
  message: string
  email_verified?: boolean
}

export interface LoginPayload {
  email: string
  password: string
}

export interface Login2faChallenge {
  challenge_token: string
  user_id: string
  requires_2fa: true
}

export type LoginResponse = TokenOut | Login2faChallenge

export interface GoogleLoginPayload {
  id_token: string
  ip_address?: string
}

export interface TelegramLoginPayload {
  auth_data: {
    id: string
    first_name: string
    last_name?: string
    username?: string
    photo_url?: string
    auth_date: string
    hash: string
  }
  ip_address?: string
}

export interface VerifyEmailPayload {
  email: string
  code: string
}

export interface ResendVerificationPayload {
  email: string
}

export const authApi = {
  // T4.1: the cookie-transport endpoints (login/register/google/telegram and
  // the email flows) run WITH credentials so the browser accepts the
  // httpOnly `bayan_refresh` Set-Cookie from the cross-origin response (CORS
  // allow-credentials is enabled by the backend). Same precedent as the
  // cookie-based /auth/refresh and /auth/logout calls below.
  register(payload: RegisterPayload) {
    return apiClient.post<RegisterResponse>('/auth/register', payload, { withCredentials: true })
  },

  login(payload: LoginPayload) {
    return apiClient.post<LoginResponse>('/auth/login', payload, { withCredentials: true })
  },

  verifyEmail(payload: VerifyEmailPayload) {
    return apiClient.post<{ verified: boolean; user_id: string }>('/auth/verify-email', payload, { withCredentials: true })
  },

  resendVerification(payload: ResendVerificationPayload) {
    return apiClient.post<{ message: string }>('/auth/resend-verification', payload, { withCredentials: true })
  },

  googleLogin(payload: GoogleLoginPayload) {
    return apiClient.post<TokenOut>('/auth/google', payload, { withCredentials: true })
  },

  telegramLogin(payload: TelegramLoginPayload) {
    return apiClient.post<TokenOut>('/auth/telegram', payload, { withCredentials: true })
  },

  logout(refreshToken?: string) {
    // T4.1: in cookie mode the backend identifies the session via the
    // httpOnly refresh cookie (and clears it) — no token material in the body.
    if (isRefreshCookieEnabled()) {
      return apiClient.post<{ was_revoked: boolean }>('/auth/logout', {}, { withCredentials: true })
    }
    return apiClient.post<{ was_revoked: boolean }>('/auth/logout', { refresh_token: refreshToken })
  },

  getMe() {
    return apiClient.get<UserOut>('/users/me')
  },
}
