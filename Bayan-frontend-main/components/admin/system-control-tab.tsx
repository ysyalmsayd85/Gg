'use client'

import { useState, useEffect, useCallback } from 'react'
import { Power } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemExtApi, type ServiceStatus } from '@/lib/api/admin-system-extended'
import { useLanguage } from '@/lib/hooks/use-language'
import { cn } from '@/lib/utils'
import { StatusBadge, TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

const SERVICE_DESCRIPTIONS: Record<string, string> = {
  harvester: 'Book harvest worker — downloads and processes books from external sources',
  discovery: 'Daily discovery pipeline — discovers new books from OpenLibrary',
  auto_classify: 'Auto-classification — automatically categorizes books after harvest',
  session_cleanup: 'Session cleanup — removes expired user sessions',
  account_purge: 'Account purge — deletes accounts pending deletion',
  content_extraction: 'Content extraction — extracts text from PDF/EPUB for reader',
  provider_refresh: 'Provider refresh — syncs auth provider profile data',
  rate_limiter: 'Rate limiter — enforces API rate limits',
}

export function SystemControlTab({ t }: { t: TFunction }) {
  const [services, setServices] = useState<ServiceStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [toggling, setToggling] = useState<string | null>(null)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const data = await adminSystemExtApi.getServices()
      setServices(data.services)
    } catch {
      toast.error(t('admin.failed_to_load_services'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => { fetchData() }, [fetchData])

  const handleToggle = useCallback(async (name: string) => {
    setToggling(name)
    try {
      const result = await adminSystemExtApi.toggleService(name)
      toast.success(result.message)
      setServices(prev =>
        prev.map(s => s.name === name ? { ...s, enabled: result.enabled } : s)
      )
    } catch {
      toast.error(t('admin.failed_to_toggle_service'))
    } finally {
      setToggling(null)
    }
  }, [t])

  if (loading) {
    return <TabLoading t={t} />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('admin.system_control_desc')}</p>
        <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
      </div>

      {services.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {services.map(service => (
            <div key={service.name} className="glass-strong rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-heading text-sm font-bold text-foreground glass-text-strong">{service.name}</h4>
                <StatusBadge
                  status={service.enabled ? t('admin.enabled') : t('admin.disabled')}
                  className={service.enabled ? 'bg-green-500/15 text-green-600' : 'bg-red-500/15 text-red-600'}
                />
              </div>
              <p className="text-xs text-muted-foreground glass-text">
                {SERVICE_DESCRIPTIONS[service.name] ?? service.name}
              </p>
              <button
                type="button"
                onClick={() => handleToggle(service.name)}
                disabled={toggling === service.name}
                className={cn(
                  'flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors disabled:opacity-50 glass-text',
                  service.enabled
                    ? 'bg-red-500/10 text-red-600 hover:bg-red-500/20'
                    : 'bg-green-500/10 text-green-600 hover:bg-green-500/20',
                )}
              >
                <Power className="size-4" />
                {toggling === service.name
                  ? t('common.loading')
                  : service.enabled
                    ? t('admin.disable')
                    : t('admin.enable')}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <TabEmptyState
          icon={Power}
          title={t('admin.no_services')}
          description={t('admin.no_services_desc')}
        />
      )}
    </div>
  )
}
