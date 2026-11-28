import apiClient from './client'
import type { TokenOut } from '@/lib/types/api'

export type ChangePasswordPayload = {
  current_password: string
  new_password: string
}

export type ChangePasswordResponse = {
  message: string
}

export type ForgotPasswordPayload = {
  email: string
}

export type ForgotPasswordResponse = {
  message: string
}

export type ResetPasswordPayload = {
  token: string
  new_password: string
}

export type ResetPasswordResponse = {
  message: string
}

export type ChangeEmailPayload = {
  new_email: string
  current_password?: string
}

export type ChangeEmailResponse = {
  message: string
}

export type ConfirmEmailChangePayload = {
  code: string
}

export type ConfirmEmailChangeResponse = {
  message: string
  email: string
}

export type Setup2faResponse = {
  provisioning_uri: string
  recovery_codes: string[]
}

export type TwoFaStatusResponse = {
  enabled: boolean
}

export type Verify2faPayload = {
  code: string
}

export type Verify2faResponse = {
  message: string
}

export type Auth2faPayload = {
  challenge_token: string
  code: string
}

export type Auth2faResponse = TokenOut

export type Disable2faPayload = {
  code: string
  password: string
}

export type Disable2faResponse = {
  message: string
}

export type UploadAvatarResponse = {
  avatar_url: string
}

export type LoginHistoryEntry = {
  id: string
  success: boolean
  provider: string
  ip_address: string | null
  failure_reason: string | null
  attempted_at: string
}

export type LoginHistoryResponse = {
  entries: LoginHistoryEntry[]
}

export type PreferencesResponse = {
  prefs: Record<string, unknown>
}

export type UpdatePreferencesPayload = {
  prefs: Record<string, unknown>
}

export type ExportDataResponse = {
  message: string
  download_url: string
}

export const accountApi = {
  changePassword(payload: ChangePasswordPayload) {
    return apiClient.put<ChangePasswordResponse>('/users/me/password', payload)
  },

  exportData() {
    return apiClient.post<ExportDataResponse>('/auth/export-data')
  },

  forgotPassword(payload: ForgotPasswordPayload) {
    return apiClient.post<ForgotPasswordResponse>('/auth/forgot-password', payload)
  },

  resetPassword(payload: ResetPasswordPayload) {
    return apiClient.post<ResetPasswordResponse>('/auth/reset-password', payload)
  },

  changeEmail(payload: ChangeEmailPayload) {
    return apiClient.post<ChangeEmailResponse>('/users/me/email/change', payload)
  },

  confirmEmailChange(payload: ConfirmEmailChangePayload) {
    return apiClient.post<ConfirmEmailChangeResponse>('/users/me/email/confirm', payload)
  },

  setup2fa() {
    return apiClient.post<Setup2faResponse>('/users/me/2fa/setup')
  },

  get2faStatus() {
    // GET /users/me/2fa/status is authoritative now (backend source of truth).
    // No error-swallowing fallback: a failure rejects so callers can surface a
    // real error rather than wrongly concluding the user is (not) enrolled.
    return apiClient
      .get<TwoFaStatusResponse>('/users/me/2fa/status')
      .then((res) => ({ data: { enabled: !!res.data?.enabled } as TwoFaStatusResponse }))
  },

  verify2fa(payload: Verify2faPayload) {
    return apiClient.post<Verify2faResponse>('/users/me/2fa/verify', payload)
  },

  auth2fa(payload: Auth2faPayload) {
    return apiClient.post<Auth2faResponse>('/auth/2fa', payload)
  },

  disable2fa(payload: Disable2faPayload) {
    return apiClient.post<Disable2faResponse>('/users/me/2fa/disable', payload)
  },

  uploadAvatar(file: File) {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.post<UploadAvatarResponse>('/users/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  getLoginHistory() {
    return apiClient.get<LoginHistoryResponse>('/users/me/login-history')
  },

  getPreferences() {
    return apiClient.get<PreferencesResponse>('/users/me/preferences')
  },

  updatePreferences(payload: UpdatePreferencesPayload) {
    return apiClient.put<PreferencesResponse>('/users/me/preferences', payload)
  },

  linkEmail(payload: { email: string; password: string }) {
    return apiClient.post<{ user_id: string; message: string }>('/auth/link-email', payload)
  },
}
