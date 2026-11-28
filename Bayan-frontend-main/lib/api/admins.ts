'use client'

import apiClient from './client'

export type Admin = {
  user_id: string
  email: string
  name: string
  granted_at: string | null
  granted_by: string | null
  granted_by_name: string | null
}

export type AdminListResponse = {
  users: Admin[]
  total: number
}

export type AddAdminPayload = {
  user_id: string
}

async function list(): Promise<Admin[]> {
  const response = await apiClient.get<AdminListResponse>('/admin/admin-users')
  return response.data.users
}

async function add(payload: AddAdminPayload): Promise<void> {
  await apiClient.post('/admin/admin-users/grant', payload)
}

async function remove(userId: string): Promise<void> {
  await apiClient.post('/admin/admin-users/revoke', { user_id: userId })
}

export const adminsApi = { list, add, remove }
