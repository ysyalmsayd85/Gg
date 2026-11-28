'use client'

import { useState, useEffect, useCallback } from 'react'
import { FileText, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemExtApi, type ReportType, type GeneratedReport } from '@/lib/api/admin-system-extended'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { StatusBadge, TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

const REPORT_STATUS_COLORS: Record<string, string> = {
  completed: 'bg-green-500/15 text-green-600',
  generating: 'bg-blue-500/15 text-blue-600',
  failed: 'bg-red-500/15 text-red-600',
}

export function SystemReportsTab({ t, language }: { t: TFunction; language: string }) {
  const [reportTypes, setReportTypes] = useState<ReportType[]>([])
  const [generatedReports, setGeneratedReports] = useState<GeneratedReport[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [generating, setGenerating] = useState<string | null>(null)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const data = await adminSystemExtApi.getReportConfig()
      setReportTypes(data.report_types)
      setGeneratedReports(data.generated_reports)
    } catch {
      toast.error(t('admin.failed_to_load_reports'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [t])

  useEffect(() => { fetchData() }, [fetchData])

  const handleGenerate = useCallback(async (typeId: string) => {
    setGenerating(typeId)
    try {
      const report = await adminSystemExtApi.generateReport(typeId)
      toast.success(t('admin.report_generated'))
      setGeneratedReports(prev => [report, ...prev])
    } catch {
      toast.error(t('admin.failed_to_generate_report'))
    } finally {
      setGenerating(null)
    }
  }, [t])

  if (loading) {
    return <TabLoading t={t} />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t('admin.reports_desc')}</p>
        <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
      </div>

      <div>
        <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.available_reports')}</h4>
        {reportTypes.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {reportTypes.map(report => (
              <div key={report.id} className="glass-strong rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <FileText className="size-5 text-primary" />
                  </div>
                  <div>
                    <h4 className="font-heading text-sm font-bold text-foreground glass-text-strong">{report.name}</h4>
                    <p className="text-xs text-muted-foreground glass-text">{report.description}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleGenerate(report.id)}
                  disabled={generating === report.id}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary/10 px-4 py-2 text-sm font-bold text-primary hover:bg-primary/20 disabled:opacity-50 glass-text"
                >
                  {generating === report.id ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      {t('admin.generating')}
                    </>
                  ) : (
                    t('admin.generate')
                  )}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <TabEmptyState
            icon={FileText}
            title={t('admin.no_report_types')}
            description={t('admin.no_report_types')}
            compact
          />
        )}
      </div>

      <div>
        <h4 className="mb-3 font-heading text-sm font-bold text-foreground">{t('admin.generated_reports')}</h4>
        {generatedReports.length > 0 ? (
          <div className="glass-strong rounded-2xl p-4 overflow-x-auto">
            <table className="w-full text-sm" aria-label={t('admin.reports')}>
              <thead>
                <tr className="border-b border-border/60 text-left text-muted-foreground">
                  <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.report_type')}</th>
                  <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.generated_at')}</th>
                  <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.status')}</th>
                  <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.summary')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {generatedReports.map(report => (
                  <tr key={report.id} className="group">
                    <td className="py-3 pr-4 text-foreground font-medium glass-text">{report.type}</td>
                    <td className="py-3 pr-4 text-muted-foreground text-xs glass-text">
                      {new Date(report.generated_at).toLocaleString(getIntlLocale(language))}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={report.status} colors={REPORT_STATUS_COLORS} />
                    </td>
                    <td className="py-3 pr-4 text-xs text-muted-foreground glass-text">
                      {report.summary ? JSON.stringify(report.summary) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <TabEmptyState
            icon={FileText}
            title={t('admin.no_generated_reports')}
            description={t('admin.no_generated_reports')}
            compact
          />
        )}
      </div>
    </div>
  )
}
