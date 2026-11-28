'use client'

import apiClient from './client'

export interface RbacRole {
  id: number
  name: string
  slug: string
  description?: string
}

export interface RbacRolesResponse {
  roles: RbacRole[]
}

export interface RbacPermissionsResponse {
  permissions: string[]
}

export const rbacApi = {
  async listRoles(): Promise<RbacRole[]> {
    const response = await apiClient.get<RbacRolesResponse>('/roles')
    return response.data.roles ?? []
  },

  async assignRole(userId: string, roleId: number): Promise<boolean> {
    const response = await apiClient.post<{ was_assigned: boolean }>('/roles/assign', {
      user_id: userId,
      role_id: roleId,
    })
    return response.data.was_assigned
  },

  async revokeRole(userId: string, roleId: number): Promise<boolean> {
    const response = await apiClient.post<{ was_revoked: boolean }>('/roles/revoke', {
      user_id: userId,
      role_id: roleId,
    })
    return response.data.was_revoked
  },

  async listMyPermissions(): Promise<string[]> {
    const response = await apiClient.get<RbacPermissionsResponse>('/roles/permissions')
    return response.data.permissions ?? []
  },
}