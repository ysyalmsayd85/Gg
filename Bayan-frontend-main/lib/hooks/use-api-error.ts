'use client'

import { useCallback } from 'react'
import { ApiError, ErrorCode } from '@/lib/types/api'
import { useLanguage } from '@/lib/hooks/use-language'

export interface ErrorDisplay {
  title: string
  message: string
  retry?: () => void
}

export function useApiError() {
  const { t } = useLanguage()

  const getErrorDisplay = useCallback(
    (error: unknown, onRetry?: () => void): ErrorDisplay => {
      if (error instanceof ApiError) {
        switch (error.code) {
          case ErrorCode.UNAUTHENTICATED:
          case ErrorCode.TOKEN_EXPIRED:
          case ErrorCode.TOKEN_INVALID:
            return {
              title: t('errors.session_expired_title'),
              message: t('errors.session_expired'),
            }
          case ErrorCode.PERMISSION_DENIED:
            return {
              title: t('errors.unauthorized_title'),
              message: t('errors.unauthorized'),
            }
          case ErrorCode.NOT_FOUND:
            return {
              title: t('errors.not_found_title'),
              message: t('errors.not_found'),
            }
          case ErrorCode.VERIFICATION_REQUIRED:
            return {
              title: t('errors.verification_required'),
              message: t('errors.verification_required_message'),
            }
          case ErrorCode.RATE_LIMITED:
            return {
              title: t('errors.rate_limited_title'),
              message: t('errors.rate_limited_message'),
            }
          case ErrorCode.QUOTA_EXCEEDED:
            return {
              title: t('errors.quota_exceeded'),
              message: t('errors.quota_exceeded_message'),
            }
          case ErrorCode.VALIDATION_ERROR:
            return {
              title: t('errors.validation_title'),
              message: error.message || t('errors.validation'),
            }
          case ErrorCode.CONFLICT:
            return {
              title: t('errors.conflict_title'),
              message: error.message || t('errors.conflict'),
            }
          case ErrorCode.NETWORK_ERROR:
            return {
              title: t('errors.network_title'),
              message: error.message || t('errors.network'),
              retry: onRetry,
            }
          default:
            return {
              title: t('errors.generic_title'),
              message: error.message || t('errors.generic'),
              retry: onRetry,
            }
        }
      }

      if (error instanceof TypeError && error.message === 'Failed to fetch') {
        return {
          title: t('errors.connection_error'),
          message: t('errors.network'),
          retry: onRetry,
        }
      }

      return {
        title: t('errors.unexpected_error'),
        message: t('errors.unexpected_error_message'),
        retry: onRetry,
      }
    },
    [t],
  )

  return { getErrorDisplay }
}
