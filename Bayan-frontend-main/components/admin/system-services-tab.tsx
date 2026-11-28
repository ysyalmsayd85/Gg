'use client'

import { useState, useEffect, useCallback } from 'react'
import { Briefcase, Clock, Play, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemApi, type JobStats, type IngestionStats } from '@/lib/api/admin-system'
import { useLanguage } from '@/lib/hooks/use-language'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { StatCard, TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

export function SystemServicesTab({ t }: { t: TFunction }) {
  const [jobStats, setJobStats] = useState<JobStats | null>(null)
  const [ingestionStats, setIngestionStats] = useState<IngestionStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [purging, setPurging] = useState(false)
  const [showPurgeDialog, setShowPurgeDialog] = useState(false)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const [jobs, ingest] = await Promise.all([
        adminSystemApi.getJobStats(),
        adminSystemApi.getIngestionStats(),
      ])
      setJobStats(jobs)
      setIngestionStats(ingest)
    } catch {
      toast.error(t('admin.failed_to_load_services'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => { fetchData() }, [fetchData])

  const handlePurgeFailed = useCallback(async () => {
    setPurging(true)
    try {
      const result = await adminSystemApi.purgeFailedJobs()
      toast.success(result.message)
      setShowPurgeDialog(false)
      fetchData(true)
    } catch {
      toast.error(t('admin.failed_to_purge_jobs'))
    } finally {
      setPurging(false)
    }
  }, [fetchData, t])

  if (loading) {
    return <TabLoading t={t} />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('admin.services_desc')}</p>
        <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
      </div>

      {jobStats && (
        <div>
          <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.job_statistics')}</h4>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard icon={Briefcase} label={t('admin.total')} value={jobStats.total} />
            <StatCard icon={Clock} label={t('admin.pending')} value={jobStats.pending} />
            <StatCard icon={Play} label={t('admin.running')} value={jobStats.running} />
            <StatCard icon={CheckCircle2} label={t('admin.completed')} value={jobStats.completed} />
            <StatCard icon={XCircle} label={t('admin.failed')} value={jobStats.failed} />
          </div>
        </div>
      )}

      {ingestionStats && (
        <div>
          <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.ingestion_pipeline')}</h4>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <StatCard icon={Briefcase} label={t('admin.total')} value={ingestionStats.total_jobs} />
            <StatCard icon={Clock} label={t('admin.pending')} value={ingestionStats.pending} />
            <StatCard icon={Play} label={t('admin.processing')} value={ingestionStats.processing} />
            <StatCard icon={CheckCircle2} label={t('admin.completed')} value={ingestionStats.completed} />
            <StatCard icon={XCircle} label={t('admin.failed')} value={ingestionStats.failed} />
            <StatCard icon={AlertTriangle} label={t('admin.needs_review')} value={ingestionStats.needs_review} />
          </div>
        </div>
      )}

      <div className="flex items-center justify-between rounded-xl border border-destructive/30 bg-destructive/5 p-4">
        <div>
          <h4 className="font-heading text-sm font-bold text-foreground">{t('admin.purge_failed_jobs')}</h4>
          <p className="text-xs text-muted-foreground">{t('admin.purge_failed_desc')}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowPurgeDialog(true)}
          className="flex items-center gap-2 rounded-xl bg-destructive/10 px-4 py-2 text-sm font-bold text-destructive hover:bg-destructive/20"
        >
          <XCircle className="size-4" />
          {t('admin.purge')}
        </button>
      </div>

      {!jobStats && !ingestionStats && (
        <TabEmptyState
          icon={Briefcase}
          title={t('admin.no_service_data')}
          description={t('admin.no_service_data_desc')}
        />
      )}

      <Dialog open={showPurgeDialog} onOpenChange={setShowPurgeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.confirm_purge')}</DialogTitle>
            <DialogDescription>{t('admin.confirm_purge_desc')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowPurgeDialog(false)}
              disabled={purging}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={handlePurgeFailed}
              disabled={purging}
            >
              {purging ? t('common.loading') : t('admin.purge')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
