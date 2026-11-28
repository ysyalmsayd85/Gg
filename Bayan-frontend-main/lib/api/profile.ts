'use client'

import apiClient from './client'

export type ProfileResponse = {
  name: string
  email: string
  email_verified: boolean
  avatar_url: string
  bio?: string
  join_date: string
  membership: string | { tenant_id: string; tier: string; limits: Record<string, number> }
}

export type Stat = {
  key: string
  label: string
  value: number
}

export type StatsResponse = {
  stats: Stat[]
}

export type ActivityItem = {
  id: string
  action: string
  description: string
  created_at: string
  metadata?: string
  timestamp?: string
}

export type ActivityResponse = {
  activities: ActivityItem[]
  total: number
}

export type DeviceSession = {
  id: string
  device_name?: string
  ip_address?: string
  user_agent?: string
  session_id?: string
  issued_at: string
  expires_at: string
  is_active: boolean
}

export type SessionsResponse = {
  sessions: DeviceSession[]
  total: number
}

async function getProfile(): Promise<ProfileResponse> {
  const response = await apiClient.get<ProfileResponse>('/users/me/profile')
  return response.data
}

async function updateProfile(data: { name?: string; avatar_url?: string; bio?: string }): Promise<ProfileResponse> {
  const response = await apiClient.put<ProfileResponse>('/users/me/profile', data)
  return response.data
}

async function getStats(): Promise<StatsResponse> {
  const response = await apiClient.get<StatsResponse>('/users/me/stats')
  return response.data
}

async function getActivity(): Promise<ActivityResponse> {
  const response = await apiClient.get<ActivityResponse>('/users/me/activity')
  return response.data
}

async function getSessions(): Promise<SessionsResponse> {
  const response = await apiClient.get<SessionsResponse>('/sessions')
  return response.data
}

async function revokeSession(sessionId: string): Promise<void> {
  await apiClient.delete(`/sessions/${sessionId}`)
}

async function revokeAllSessions(): Promise<void> {
  await apiClient.delete('/sessions')
}

// FP-7.4 (advisory): the account-deletion dialog collects the user's password;
// it is forwarded in the DELETE body so the backend MAY challenge the deletion.
// The request is authorized by the session either way.
async function deleteAccount(password?: string): Promise<{ scheduled: boolean; purge_at: string }> {
  const response = await apiClient.delete<{ scheduled: boolean; purge_at: string }>(
    '/users/me',
    password ? { data: { password } } : undefined,
  )
  return response.data
}

export const profileApi = {
  getProfile,
  updateProfile,
  getStats,
  getActivity,
  getSessions,
  revokeSession,
  revokeAllSessions,
  deleteAccount,
}
