'use client'

import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'

export interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  label?: string
  className?: string
}

const sizeMap = {
  sm: 'size-4',
  md: 'size-6',
  lg: 'size-9',
}

export function LoadingSpinner({ size = 'md', label, className }: LoadingSpinnerProps) {
  const { t } = useLanguage()
  const resolvedLabel = label ?? t('common.loading')
  return (
    <div
      role="status"
      className={cn('flex flex-col items-center justify-center gap-3 text-muted-foreground', className)}
    >
      <Loader2 className={cn('animate-spin text-primary', sizeMap[size])} aria-hidden="true" />
      {resolvedLabel && <span className="text-sm font-medium">{resolvedLabel}</span>}
      <span className="sr-only">{resolvedLabel}</span>
    </div>
  )
}
