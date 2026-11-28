'use client'

import { useEffect } from 'react'
import { useLanguageStore } from '@/lib/stores/language-store'
import { useLanguage } from '@/lib/hooks/use-language'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Global error:', error)
  }, [error])

  const direction = useLanguageStore((s) => s.direction)
  const language = useLanguageStore((s) => s.language)
  const { t } = useLanguage()

  return (
    <html lang={language} dir={direction}>
      <body>
        <div
          style={{
            display: 'flex',
            minHeight: '100vh',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <div style={{ textAlign: 'center', padding: '2rem' }}>
            <h2
              style={{
                fontSize: '1.5rem',
                fontWeight: 'bold',
                color: '#dc2626',
                marginBottom: '0.5rem',
              }}
            >
              {t('error.title')}
            </h2>
            <p
              style={{
                color: '#6b7280',
                marginBottom: '1.5rem',
              }}
            >
              {error.message || t('error.description')}
            </p>
            <button
              onClick={reset}
              style={{
                padding: '0.5rem 1.5rem',
                backgroundColor: '#2563eb',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                cursor: 'pointer',
                fontSize: '0.875rem',
              }}
            >
              {t('error.try_again')}
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
