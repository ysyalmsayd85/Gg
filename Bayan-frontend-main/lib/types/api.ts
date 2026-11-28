export const ErrorCode = {
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  NOT_FOUND: 'NOT_FOUND',
  QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TOKEN_INVALID: 'TOKEN_INVALID',
  VERIFICATION_REQUIRED: 'VERIFICATION_REQUIRED',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  RATE_LIMITED: 'RATE_LIMITED',
  CONFLICT: 'CONFLICT',
  INVALID_INPUT: 'INVALID_INPUT',
  UNAVAILABLE: 'UNAVAILABLE',
  INTERNAL: 'INTERNAL',
  NETWORK_ERROR: 'NETWORK_ERROR',
} as const

export type ErrorCodeType = (typeof ErrorCode)[keyof typeof ErrorCode]

export class ApiError extends Error {
  constructor(
    public code: ErrorCodeType,
    public status: number,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export interface TokenOut {
  access_token: string
  refresh_token: string
  token_type: 'bearer'
  expires_in: number
  user_id: string
  tenant_id: string
  is_new_user?: boolean
}

export interface UserOut {
  id: string
  email: string
  display_name: string
  avatar_url: string
  language: string
  status: string
  tenant_id: string
}

export interface BookOut {
  id: number
  title: string
  author: string
  description: string
  tags: string[]
  pub_year: number
  category_id: number
  category_name?: string
  file_url: string
  cover_url?: string
  file_size_mb: number
  views: number
  downloads: number
  rating?: number
  tenant_id?: string
  license?: string
  provenance?: string
}

export interface PaginatedResponse<T> {
  results: T[]
  total: number
  page: number
  page_size: number
  has_next: boolean
  from_scraper: boolean
}

export interface SessionOut {
  id: string
  user_id: string
  issued_at: string
  expires_at: string
  is_active: boolean
}

export interface TierOut {
  tier: string
  max_books: number
  max_users: number
  api_rate_per_minute: number
  harvester_priority: number
}

export interface RequestOut {
  request_id: string
  status: string
  is_new: boolean
  title?: string
  author?: string
  created_at?: string
}

export interface CategoryOut {
  id: number
  name: string
  parent_id: number | null
  book_count?: number
}
