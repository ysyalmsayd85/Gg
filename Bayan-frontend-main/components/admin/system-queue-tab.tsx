'use client'

import { useState, useEffect, useCallback } from 'react'
import { ListOrdered } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemExtApi, type QueueStatus } from '@/lib/api/admin-system-extended'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { StatCard, StatusBadge, TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

const QUEUE_STATUS_COLORS: Record<string, string> = {
  queued: 'bg-yellow-500/15 text-yellow-600',
  processing: 'bg-blue-500/15 text-blue-600',
  fulfilled: 'bg-green-500/15 text-green-600',
  failed: 'bg-red-500/15 text-red-600',
}

export function SystemQueueTab({ t, language }: { t: TFunction; language: string }) {
  const [queue, setQueue] = useState<QueueStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const data = await adminSystemExtApi.getQueueStatus()
      setQueue(data)
    } catch {
      toast.error(t('admin.failed_to_load_queue'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => { fetchData() }, [fetchData])

  if (loading) {
    return <TabLoading t={t} />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('admin.queue_desc')}</p>
        <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
      </div>

      {queue && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard icon={ListOrdered} label={t('admin.total')} value={queue.total_items} />
            <StatCard icon={ListOrdered} label={t('admin.queued')} value={queue.queued} color="text-yellow-600" />
            <StatCard icon={ListOrdered} label={t('admin.processing')} value={queue.processing} color="text-blue-600" />
            <StatCard icon={ListOrdered} label={t('admin.fulfilled')} value={queue.fulfilled} color="text-green-600" />
            <StatCard icon={ListOrdered} label={t('admin.failed')} value={queue.failed} color="text-red-600" />
          </div>

          {queue.recent_items.length > 0 && (
            <div className="glass-strong rounded-2xl p-4 overflow-x-auto">
              <h4 className="mb-3 font-heading text-sm font-bold text-foreground glass-text-strong">{t('admin.recent_items')}</h4>
              <table className="w-full text-sm" aria-label={t('admin.queue')}>
                <thead>
                  <tr className="border-b border-border/60 text-left text-muted-foreground">
                    <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.title')}</th>
                    <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.author')}</th>
                    <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.source')}</th>
                    <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.status')}</th>
                    <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.added_date')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {queue.recent_items.map((item, i) => (
                    <tr key={i} className="group">
                      <td className="py-3 pr-4 text-foreground font-medium glass-text">
                        {String(item.title ?? '—')}
                      </td>
                      <td className="py-3 pr-4 text-foreground glass-text">
                        {String(item.author ?? '—')}
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground text-xs glass-text">
                        {String(item.source ?? '—')}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={String(item.status ?? 'unknown')} colors={QUEUE_STATUS_COLORS} />
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground text-xs glass-text">
                        {item.added_date ? new Date(String(item.added_date)).toLocaleString(getIntlLocale(language)) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {queue.recent_items.length === 0 && (
            <TabEmptyState
              icon={ListOrdered}
              title={t('admin.no_queue_items')}
              description={t('admin.no_queue_items_desc')}
            />
          )}
        </>
      )}

      {!queue && (
        <TabEmptyState
          icon={ListOrdered}
          title={t('admin.no_queue_data')}
          description={t('admin.no_queue_data_desc')}
        />
      )}
    </div>
  )
}
