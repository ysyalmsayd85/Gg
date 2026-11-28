'use client'

import apiClient from './client'

export type ApiKey = {
  id: string
  name: string
  key_prefix: string
  scopes: string[]
  is_active: boolean
  created_at: string
  last_used_at: string | null
}

export type ApiKeyCreated = {
  key_id: string
  plaintext_key: string
  key_prefix: string
  name: string
  scopes: string[]
}

export const apiKeysApi = {
  async list(): Promise<ApiKey[]> {
    const response = await apiClient.get<{ keys: ApiKey[] }>('/api-keys')
    return response.data.keys
  },

  async create(name: string, scopes?: string[]): Promise<ApiKeyCreated> {
    const response = await apiClient.post<ApiKeyCreated>('/api-keys', {
      name,
      scopes: scopes || ['books:read'],
    })
    return response.data
  },

  async revoke(keyId: string): Promise<void> {
    await apiClient.delete(`/api-keys/${keyId}`)
  },
}
