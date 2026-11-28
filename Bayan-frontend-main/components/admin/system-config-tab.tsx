'use client'

import { useState, useEffect, useCallback } from 'react'
import { Settings } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemApi, type SystemConfig } from '@/lib/api/admin-system'
import { useLanguage } from '@/lib/hooks/use-language'
import { ConfigItem, TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

export function SystemConfigTab({ t }: { t: TFunction }) {
  const [config, setConfig] = useState<SystemConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const data = await adminSystemApi.getConfig()
      setConfig(data)
    } catch {
      toast.error(t('admin.failed_to_load_config'))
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
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{t('admin.config_desc')}</p>
        <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
      </div>

      {config && (
        <div className="space-y-4">
          <div className="glass-strong rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 mb-2">
              <Settings className="size-4 text-primary" />
              <h4 className="font-heading text-sm font-bold text-foreground glass-text-strong">{t('admin.general')}</h4>
            </div>
            <ConfigItem label={t('admin.app_name')} value={config.app_name} />
            <ConfigItem label={t('admin.version')} value={config.version} />
            <ConfigItem label={t('admin.environment')} value={config.environment} />
          </div>

          <div className="glass-strong rounded-2xl p-6 space-y-3">
            <h4 className="font-heading text-sm font-bold text-foreground mb-2 glass-text-strong">{t('admin.storage')}</h4>
            <ConfigItem label={t('admin.storage_backend')} value={config.storage_backend} />
            <ConfigItem label={t('admin.database_type')} value={config.database_type} />
            <ConfigItem label={t('admin.redis_configured')} value={config.redis_configured ? t('common.yes') : t('common.no')} />
          </div>

          <div className="glass-strong rounded-2xl p-6 space-y-3">
            <h4 className="font-heading text-sm font-bold text-foreground mb-2 glass-text-strong">{t('admin.llm_models')}</h4>
            <ConfigItem label={t('admin.primary_model')} value={config.llm_primary_model} />
            <ConfigItem label={t('admin.fallback_model')} value={config.llm_fallback_model} />
          </div>

          <div className="glass-strong rounded-2xl p-6 space-y-3">
            <h4 className="font-heading text-sm font-bold text-foreground mb-2 glass-text-strong">{t('admin.api_settings')}</h4>
            <ConfigItem label={t('admin.cors_origins')} value={config.cors_origins_count} />
            <ConfigItem label={t('admin.rate_limiting')} value={config.rate_limit_enabled ? t('common.yes') : t('common.no')} />
            <ConfigItem label={t('admin.api_docs')} value={config.api_docs_exposed ? t('common.yes') : t('common.no')} />
          </div>
        </div>
      )}

      {!config && (
        <TabEmptyState
          icon={Settings}
          title={t('admin.no_config_data')}
          description={t('admin.no_config_data_desc')}
        />
      )}
    </div>
  )
}
