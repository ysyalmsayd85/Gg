'use client'

import { useEffect } from 'react'
import { AlertTriangle, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/lib/hooks/use-language'

export default function SegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { t } = useLanguage()
  useEffect(() => {
    console.error('Segment error:', error)
  }, [error])

  return (
    <div className="flex min-h-[40vh] items-center justify-center px-4 py-12">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-2xl border border-destructive/30 bg-destructive/5 px-6 py-12 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="size-8" aria-hidden="true" />
        </span>
        <h2 className="text-balance text-xl font-bold text-foreground">
          {t('error.title')}
        </h2>
        <p className="text-pretty leading-relaxed text-muted-foreground">
          {error.message || t('error.description')}
        </p>
        {error.digest && (
          <p className="text-xs text-muted-foreground/60">
            {t('errors.error_number')}{error.digest}
          </p>
        )}
        <Button
          onClick={reset}
          className="touch-target mt-2 gap-2 rounded-full px-6"
        >
          <RotateCw className="size-4" aria-hidden="true" />
          {t('error.try_again')}
        </Button>
      </div>
    </div>
  )
}
