'use client'

import { useState, useEffect, useCallback } from 'react'
import { BookOpen, Users, MessageSquare, ClipboardList, HardDrive } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemExtApi, type SystemStatsOverview } from '@/lib/api/admin-system-extended'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { ProgressBar, StatCard, TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

export function SystemStatsEnhancedTab({ t, language }: { t: TFunction; language: string }) {
  const [stats, setStats] = useState<SystemStatsOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const data = await adminSystemExtApi.getStatsOverview()
      setStats(data)
    } catch {
      toast.error(t('admin.failed_to_load_stats'))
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
        <p className="text-sm text-muted-foreground">{t('admin.stats_enhanced_desc')}</p>
        <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
      </div>

      {stats && (
        <>
          <div>
            <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.overview')}</h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard icon={BookOpen} label={t('admin.total_books')} value={stats.total_books.toLocaleString(getIntlLocale(language))} />
              <StatCard icon={Users} label={t('admin.total_users')} value={stats.total_users.toLocaleString(getIntlLocale(language))} />
              <StatCard icon={MessageSquare} label={t('admin.total_reviews')} value={stats.total_reviews.toLocaleString(getIntlLocale(language))} />
              <StatCard icon={ClipboardList} label={t('admin.total_requests')} value={stats.total_requests.toLocaleString(getIntlLocale(language))} />
            </div>
          </div>

          <div>
            <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.todays_metrics')}</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <StatCard icon={Users} label={t('admin.new_users_today')} value={stats.new_users_today} />
              <StatCard icon={BookOpen} label={t('admin.books_added_today')} value={stats.books_added_today} />
            </div>
          </div>

          <div>
            <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.system_metrics')}</h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <StatCard icon={Users} label={t('admin.active_sessions')} value={stats.active_sessions} />
              <StatCard icon={ClipboardList} label={t('admin.queue_depth')} value={stats.queue_depth} />
            </div>
          </div>

          <div>
            <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.storage')}</h4>
            <div className="glass-strong rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                <HardDrive className="size-5 text-primary" />
                <h4 className="font-heading text-sm font-bold text-foreground glass-text-strong">{t('admin.disk_usage')}</h4>
              </div>
              <div className="flex items-center gap-6 text-sm text-muted-foreground">
                <span className="glass-text">{t('admin.used')}: {stats.storage_used_gb !== null ? `${stats.storage_used_gb.toFixed(1)} GB` : '—'}</span>
                <span className="glass-text">{t('admin.free')}: {stats.storage_free_gb !== null ? `${stats.storage_free_gb.toFixed(1)} GB` : '—'}</span>
              </div>
              {stats.storage_used_gb !== null && stats.storage_free_gb !== null && (
                <ProgressBar
                  percent={((stats.storage_used_gb) / (stats.storage_used_gb + stats.storage_free_gb)) * 100}
                  label={t('admin.storage')}
                />
              )}
              {stats.storage_used_gb !== null && stats.storage_free_gb !== null && (
                <p className="text-xs text-muted-foreground glass-text">
                  {((stats.storage_used_gb / (stats.storage_used_gb + stats.storage_free_gb)) * 100).toFixed(1)}% {t('admin.used').toLowerCase()}
                </p>
              )}
            </div>
          </div>
        </>
      )}

      {!stats && (
        <TabEmptyState
          icon={BookOpen}
          title={t('admin.no_stats')}
          description={t('admin.no_stats_desc')}
        />
      )}
    </div>
  )
}
