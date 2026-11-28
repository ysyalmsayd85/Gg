'use client'

import { useEffect, useState } from 'react'
import { HardDrive } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let i = 0
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024
    i += 1
  }
  return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`
}

export interface OfflineStorageEstimate {
  usage?: number
  quota?: number
}

interface OfflineStorageCardProps {
  count: number
}

export function OfflineStorageCard({ count }: OfflineStorageCardProps) {
  const { t } = useLanguage()
  const [estimate, setEstimate] = useState<OfflineStorageEstimate | null>(null)

  useEffect(() => {
    let cancelled = false
    if (typeof navigator !== 'undefined' && typeof navigator.storage?.estimate === 'function') {
      navigator.storage
        .estimate()
        .then((est) => {
          if (!cancelled) setEstimate(est)
        })
        .catch(() => {})
    } else {
      setEstimate({ usage: 0, quota: 0 })
    }
    return () => {
      cancelled = true
    }
  }, [])

  const used = typeof estimate?.usage === 'number' ? estimate.usage : null
  const quota = typeof estimate?.quota === 'number' && (estimate.quota as number) > 0 ? (estimate.quota as number) : null

  return (
    <div className="glass-surface flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl px-3 py-2 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5 font-medium text-card-foreground">
        <HardDrive className="size-3.5" aria-hidden="true" />
        {t('library.offline_storage_title')}
      </span>
      <span>{t('library.offline_storage_books', { count })}</span>
      {used !== null && quota !== null ? (
        <span>
          {t('library.offline_storage_usage', {
            used: formatBytes(used),
            quota: formatBytes(quota),
          })}
        </span>
      ) : (
        <span>{t('library.offline_storage_unavailable')}</span>
      )}
    </div>
  )
}