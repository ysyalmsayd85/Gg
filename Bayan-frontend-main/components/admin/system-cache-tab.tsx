'use client'

import { useState, useEffect, useCallback } from 'react'
import { Database, Trash2, Search } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemApi, type CacheInfo } from '@/lib/api/admin-system'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { StatCard, TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

export function SystemCacheTab({ t, language }: { t: TFunction; language: string }) {
  const [cacheInfo, setCacheInfo] = useState<CacheInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [flushing, setFlushing] = useState(false)
  const [showFlushDialog, setShowFlushDialog] = useState(false)
  const [pattern, setPattern] = useState('')
  const [flushingPattern, setFlushingPattern] = useState(false)
  const [showPatternDialog, setShowPatternDialog] = useState(false)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const data = await adminSystemApi.getCacheInfo()
      setCacheInfo(data)
    } catch {
      toast.error(t('admin.failed_to_load_cache'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => { fetchData() }, [fetchData])

  const handleFlushAll = useCallback(async () => {
    setFlushing(true)
    try {
      const result = await adminSystemApi.flushCache()
      toast.success(result.message)
      setShowFlushDialog(false)
      fetchData(true)
    } catch {
      toast.error(t('admin.failed_to_flush_cache'))
    } finally {
      setFlushing(false)
    }
  }, [fetchData, t])

  const handleFlushPattern = useCallback(async () => {
    if (!pattern.trim()) return
    setFlushingPattern(true)
    try {
      const result = await adminSystemApi.flushCachePattern(pattern.trim())
      toast.success(result.message)
      setPattern('')
      setShowPatternDialog(false)
      fetchData(true)
    } catch {
      toast.error(t('admin.failed_to_flush_pattern'))
    } finally {
      setFlushingPattern(false)
    }
  }, [pattern, fetchData, t])

  if (loading) {
    return <TabLoading t={t} />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('admin.cache_desc')}</p>
        <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
      </div>

      {cacheInfo && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard icon={Database} label={t('admin.total_keys')} value={cacheInfo.keys_total.toLocaleString(getIntlLocale(language))} />
            <StatCard icon={Database} label={t('admin.memory_used')} value={cacheInfo.memory_used_human} />
            {cacheInfo.hit_rate !== undefined && (
              <StatCard icon={Database} label={t('admin.hit_rate')} value={`${(cacheInfo.hit_rate * 100).toFixed(1)}%`} />
            )}
          </div>

          {cacheInfo.top_keys && cacheInfo.top_keys.length > 0 && (
            <div>
              <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.top_keys')}</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm" aria-label={t('admin.top_keys')}>
                  <thead>
                    <tr className="border-b border-border/60 text-left text-muted-foreground">
                      {Object.keys(cacheInfo.top_keys[0]).map((key) => (
                        <th key={key} scope="col" className="pb-3 pr-4 font-medium glass-text">{key}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {cacheInfo.top_keys.map((row, i) => (
                      <tr key={i} className="group">
                        {Object.values(row).map((val, j) => (
                          <td key={j} className="py-3 pr-4 text-foreground glass-text">
                            {typeof val === 'object' ? JSON.stringify(val) : String(val ?? '—')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="glass-strong rounded-2xl p-6 space-y-4">
            <h4 className="font-heading text-sm font-bold text-foreground glass-text-strong">{t('admin.flush_pattern')}</h4>
            <div className="flex items-center gap-2">
              <input
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                placeholder={t('admin.pattern_placeholder')}
                className="flex-1 rounded-xl bg-accent/30 px-3 py-2 text-sm text-foreground"
              />
              <button
                type="button"
                onClick={() => setShowPatternDialog(true)}
                disabled={flushingPattern || !pattern.trim()}
                className="flex items-center gap-2 rounded-xl bg-primary/10 px-4 py-2 text-sm font-bold text-primary hover:bg-primary/20 disabled:opacity-50 glass-text"
              >
                <Search className="size-4" />
                {flushingPattern ? t('common.loading') : t('admin.flush')}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-destructive/30 bg-destructive/5 p-4">
            <div>
              <h4 className="font-heading text-sm font-bold text-foreground">{t('admin.flush_all_cache')}</h4>
              <p className="text-xs text-muted-foreground">{t('admin.flush_all_desc')}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowFlushDialog(true)}
              className="flex items-center gap-2 rounded-xl bg-destructive/10 px-4 py-2 text-sm font-bold text-destructive hover:bg-destructive/20"
            >
              <Trash2 className="size-4" />
              {t('admin.flush_all')}
            </button>
          </div>
        </>
      )}

      {!cacheInfo && (
        <TabEmptyState
          icon={Database}
          title={t('admin.no_cache_data')}
          description={t('admin.no_cache_data_desc')}
        />
      )}

      <Dialog open={showFlushDialog} onOpenChange={setShowFlushDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.confirm_flush_all')}</DialogTitle>
            <DialogDescription>{t('admin.confirm_flush_all_desc')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowFlushDialog(false)}
              disabled={flushing}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleFlushAll}
              disabled={flushing}
            >
              {flushing ? t('common.loading') : t('admin.flush_all')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showPatternDialog} onOpenChange={setShowPatternDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.confirm_flush_pattern')}</DialogTitle>
            <DialogDescription>{t('admin.confirm_flush_pattern_desc', { pattern: pattern.trim() })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowPatternDialog(false)}
              disabled={flushingPattern}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handleFlushPattern}
              disabled={flushingPattern}
            >
              {flushingPattern ? t('common.loading') : t('admin.flush')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
