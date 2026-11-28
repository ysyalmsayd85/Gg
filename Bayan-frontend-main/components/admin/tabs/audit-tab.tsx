'use client'

import { useMemo, useState } from 'react'
import { ScrollText, Fingerprint, Search, X } from 'lucide-react'
import { getIntlLocale } from '@/lib/i18n'
import { useAdmin } from '@/lib/hooks/use-admin'
import { useLanguage } from '@/lib/hooks/use-language'

export function AuditTab({ events, loading, t, language }: {
  events: ReturnType<typeof useAdmin>['auditEvents']
  loading: boolean
  t: ReturnType<typeof useLanguage>['t']
  language: string
}) {
  const [actionFilter, setActionFilter] = useState('')
  const [actorFilter, setActorFilter] = useState('')

  /**
   * `GET /admin/audit-log` only accepts `limit`, so filtering happens over the
   * loaded page rather than by adding server-side query params.
   */
  const filteredEvents = useMemo(() => {
    const action = actionFilter.trim().toLowerCase()
    const actor = actorFilter.trim().toLowerCase()
    return events.filter((event) => {
      if (action && !event.action.toLowerCase().includes(action)) return false
      if (actor) {
        const who = (event.actor_name || event.actor_id?.toString() || 'system').toLowerCase()
        if (!who.includes(actor)) return false
      }
      return true
    })
  }, [events, actionFilter, actorFilter])

  const hasFilters = actionFilter.trim().length > 0 || actorFilter.trim().length > 0

  const clearFilters = () => {
    setActionFilter('')
    setActorFilter('')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (events.length === 0) {
    return (
      <div className="glass-strong flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
        <ScrollText className="mb-4 size-12 text-muted-foreground/40" />
        <h3 className="font-heading text-lg font-bold text-foreground">{t('admin.audit_empty_title')}</h3>
        <p className="mt-1.5 max-w-xs text-sm text-muted-foreground">
          {t('admin.audit_empty_desc')}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="glass-strong rounded-2xl p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[12rem]">
            <label htmlFor="audit-filter-action" className="mb-1 block text-xs font-medium text-muted-foreground">
              {t('admin.audit_filter_action')}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                id="audit-filter-action"
                type="search"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                placeholder={t('admin.audit_filter_action_placeholder')}
                aria-label={t('admin.audit_filter_action')}
                className="w-full rounded-xl bg-accent/30 ps-9 pe-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>
          <div className="flex-1 min-w-[12rem]">
            <label htmlFor="audit-filter-actor" className="mb-1 block text-xs font-medium text-muted-foreground">
              {t('admin.audit_filter_actor')}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                id="audit-filter-actor"
                type="search"
                value={actorFilter}
                onChange={(e) => setActorFilter(e.target.value)}
                placeholder={t('admin.audit_filter_actor_placeholder')}
                aria-label={t('admin.audit_filter_actor')}
                className="w-full rounded-xl bg-accent/30 ps-9 pe-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="flex items-center gap-1.5 rounded-xl bg-accent/40 px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent/60"
            >
              <X className="size-4" />
              {t('admin.audit_clear_filters')}
            </button>
          )}
          <p className="ms-auto text-xs text-muted-foreground" aria-live="polite">
            {t('admin.audit_filter_results', { count: filteredEvents.length, total: events.length })}
          </p>
        </div>
      </div>

      {filteredEvents.length === 0 ? (
        <div className="glass-strong flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <Search className="mb-3 size-10 text-muted-foreground/40" aria-hidden="true" />
          <p className="text-sm font-medium text-foreground">{t('admin.audit_no_matches_title')}</p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">{t('admin.audit_no_matches_desc')}</p>
        </div>
      ) : (
        <div className="glass-strong rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm" role="table" aria-label={t('admin.audit_table_label')}>
              <thead>
                <tr className="border-b border-border/60">
                  <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-right font-bold text-foreground">{t('admin.th_action')}</th>
                  <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-right font-bold text-foreground">{t('admin.th_user')}</th>
                  <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-left font-bold text-foreground">{t('admin.th_signature')}</th>
                  <th scope="col" className="sticky top-0 z-10 bg-card px-4 py-3 text-left font-bold text-foreground">{t('admin.th_date')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map((event) => (
                  <tr key={event.id} className="border-b border-border/40 transition-colors hover:bg-accent/30">
                    <td className="px-4 py-3 font-semibold text-foreground">{event.action}</td>
                    <td className="px-4 py-3 text-muted-foreground">{event.actor_name || event.actor_id?.toString() || 'system'}</td>
                    <td className="px-4 py-3">
                      <code className="inline-flex items-center gap-1 rounded-md bg-accent/30 px-2 py-0.5 text-xs font-mono text-muted-foreground" dir="ltr">
                        <Fingerprint className="size-3" />
                        {event.id.slice(0, 16)}...
                      </code>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground" dir="ltr">
                      {new Date(event.timestamp).toLocaleString(getIntlLocale(language))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}