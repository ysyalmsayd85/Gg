import { describe, it, expect } from 'vitest'
import { ApiError, ErrorCode } from '@/lib/types/api'

describe('ErrorCode', () => {
  it('has all expected codes', () => {
    expect(ErrorCode.UNAUTHENTICATED).toBe('UNAUTHENTICATED')
    expect(ErrorCode.TOKEN_EXPIRED).toBe('TOKEN_EXPIRED')
    expect(ErrorCode.PERMISSION_DENIED).toBe('PERMISSION_DENIED')
    expect(ErrorCode.NOT_FOUND).toBe('NOT_FOUND')
    expect(ErrorCode.QUOTA_EXCEEDED).toBe('QUOTA_EXCEEDED')
    expect(ErrorCode.VALIDATION_ERROR).toBe('VALIDATION_ERROR')
    expect(ErrorCode.RATE_LIMITED).toBe('RATE_LIMITED')
    expect(ErrorCode.CONFLICT).toBe('CONFLICT')
    expect(ErrorCode.INVALID_INPUT).toBe('INVALID_INPUT')
    expect(ErrorCode.UNAVAILABLE).toBe('UNAVAILABLE')
    expect(ErrorCode.INTERNAL).toBe('INTERNAL')
  })
})

describe('ApiError', () => {
  it('creates with code, status, and message', () => {
    const err = new ApiError(ErrorCode.NOT_FOUND, 404, 'Not found')
    expect(err.code).toBe(ErrorCode.NOT_FOUND)
    expect(err.status).toBe(404)
    expect(err.message).toBe('Not found')
    expect(err.name).toBe('ApiError')
  })

  it('carries optional details', () => {
    const err = new ApiError(ErrorCode.VALIDATION_ERROR, 422, 'Invalid', { field: 'email' })
    expect(err.details).toEqual({ field: 'email' })
  })

  it('is instanceof Error', () => {
    const err = new ApiError(ErrorCode.INTERNAL, 500, 'Oops')
    expect(err).toBeInstanceOf(Error)
  })
})
