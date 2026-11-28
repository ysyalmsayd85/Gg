import { describe, it, expect } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useApiError } from '@/lib/hooks/use-api-error'
import { ApiError, ErrorCode } from '@/lib/types/api'

vi.mock('@/lib/hooks/use-language', () => ({
  useLanguage: () => ({
    t: (key: string) => key,
    language: 'en',
    direction: 'ltr',
    changeLanguage: vi.fn(),
    isReady: true,
  }),
}))

describe('useApiError', () => {
  it('returns auth message for UNAUTHENTICATED', () => {
    const { result } = renderHook(() => useApiError())
    const error = new ApiError(ErrorCode.UNAUTHENTICATED, 401, 'Unauthenticated')
    const display = result.current.getErrorDisplay(error)
    expect(display.title).toBe('errors.session_expired_title')
    expect(display.message).toBe('errors.session_expired')
  })

  it('returns permission message for PERMISSION_DENIED', () => {
    const { result } = renderHook(() => useApiError())
    const error = new ApiError(ErrorCode.PERMISSION_DENIED, 403, 'Forbidden')
    const display = result.current.getErrorDisplay(error)
    expect(display.title).toBe('errors.unauthorized_title')
  })

  it('returns not found message for NOT_FOUND', () => {
    const { result } = renderHook(() => useApiError())
    const error = new ApiError(ErrorCode.NOT_FOUND, 404, 'Not found')
    const display = result.current.getErrorDisplay(error)
    expect(display.title).toBe('errors.not_found_title')
  })

  it('returns quota message for QUOTA_EXCEEDED', () => {
    const { result } = renderHook(() => useApiError())
    const error = new ApiError(ErrorCode.QUOTA_EXCEEDED, 429, 'Quota')
    const display = result.current.getErrorDisplay(error)
    expect(display.title).toBe('errors.quota_exceeded')
  })

  it('returns rate limit message for RATE_LIMITED', () => {
    const { result } = renderHook(() => useApiError())
    const error = new ApiError(ErrorCode.RATE_LIMITED, 429, 'Rate limit')
    const display = result.current.getErrorDisplay(error)
    expect(display.title).toBe('errors.rate_limited_title')
  })

  it('returns validation message for VALIDATION_ERROR', () => {
    const { result } = renderHook(() => useApiError())
    const error = new ApiError(ErrorCode.VALIDATION_ERROR, 422, 'Invalid email')
    const display = result.current.getErrorDisplay(error)
    expect(display.title).toBe('errors.validation_title')
    expect(display.message).toBe('Invalid email')
  })

  it('returns verification required message for VERIFICATION_REQUIRED', () => {
    const { result } = renderHook(() => useApiError())
    const error = new ApiError(ErrorCode.VERIFICATION_REQUIRED, 403, 'Please verify')
    const display = result.current.getErrorDisplay(error)
    expect(display.title).toBe('errors.verification_required')
  })

  it('returns conflict message for CONFLICT', () => {
    const { result } = renderHook(() => useApiError())
    const error = new ApiError(ErrorCode.CONFLICT, 409, 'Conflict')
    const display = result.current.getErrorDisplay(error)
    expect(display.title).toBe('errors.conflict_title')
  })

  it('handles network error', () => {
    const { result } = renderHook(() => useApiError())
    const error = new TypeError('Failed to fetch')
    const display = result.current.getErrorDisplay(error)
    expect(display.title).toBe('errors.connection_error')
  })

  it('handles unknown error', () => {
    const { result } = renderHook(() => useApiError())
    const error = new Error('Something weird')
    const display = result.current.getErrorDisplay(error)
    expect(display.title).toBe('errors.unexpected_error')
  })

  it('passes retry callback through', () => {
    const { result } = renderHook(() => useApiError())
    const retryFn = () => {}
    const error = new ApiError(ErrorCode.INTERNAL, 500, 'Server error')
    const display = result.current.getErrorDisplay(error, retryFn)
    expect(display.retry).toBe(retryFn)
  })
})
