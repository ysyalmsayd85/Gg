'use client'

import apiClient from './client'

function extractStrings(arr: unknown[]): string[] {
  return arr.filter((item): item is string => typeof item === 'string')
}

function extractRoleSlug(role: unknown): string | null {
  if (typeof role === 'string') return role
  if (role && typeof role === 'object' && 'slug' in role && typeof (role as Record<string, unknown>).slug === 'string') {
    return (role as Record<string, unknown>).slug as string
  }
  return null
}

export const rolesApi = {
  async getPermissions(): Promise<string[]> {
    const response = await apiClient.get('/roles/permissions')
    const data = response.data

    if (Array.isArray(data)) {
      return extractStrings(data)
    }

    if (data && typeof data === 'object') {
      const result: string[] = []

      // Extract permission strings
      if (Array.isArray(data.permissions)) {
        result.push(...extractStrings(data.permissions))
      }

      // Extract role slugs — the backend may use roles instead of granular permissions
      if (Array.isArray(data.roles)) {
        for (const role of data.roles) {
          const slug = extractRoleSlug(role)
          if (slug) result.push(slug)
        }
      }

      if (result.length > 0) return result

      // Fallback: try the first array property found
      for (const key of Object.keys(data)) {
        if (Array.isArray(data[key])) {
          return extractStrings(data[key])
        }
      }
    }

    console.error('[rolesApi] Unexpected /roles/permissions response shape:', data)
    return []
  },
}
