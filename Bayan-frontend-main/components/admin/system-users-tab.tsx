'use client'

import { useState, useEffect, useCallback } from 'react'
import { Users } from 'lucide-react'
import { toast } from 'sonner'
import { adminSystemExtApi, type UserPresence } from '@/lib/api/admin-system-extended'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { StatCard, TabEmptyState, TabLoading, TabRefreshButton } from './system-tab-ui'

type TFunction = ReturnType<typeof useLanguage>['t']

export function SystemUsersTab({ t, language }: { t: TFunction; language: string }) {
  const [users, setUsers] = useState<UserPresence[]>([])
  const [totalUsers, setTotalUsers] = useState(0)
  const [onlineUsers, setOnlineUsers] = useState(0)
  const [offlineUsers, setOfflineUsers] = useState(0)
  const [activeSessions, setActiveSessions] = useState(0)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    try {
      const data = await adminSystemExtApi.getUserPresence()
      setUsers(data.users)
      setTotalUsers(data.total_users)
      setOnlineUsers(data.online_users)
      setOfflineUsers(data.offline_users)
      setActiveSessions(data.active_sessions)
    } catch {
      toast.error(t('admin.failed_to_load_users'))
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
        <p className="text-sm text-muted-foreground">{t('admin.users_desc')}</p>
        <TabRefreshButton t={t} refreshing={refreshing} onRefresh={() => fetchData(true)} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label={t('admin.total_users')} value={totalUsers} />
        <StatCard icon={Users} label={t('admin.online')} value={onlineUsers} className="border-green-500/20" />
        <StatCard icon={Users} label={t('admin.offline')} value={offlineUsers} />
        <StatCard icon={Users} label={t('admin.active_sessions')} value={activeSessions} />
      </div>

      {users.length > 0 ? (
        <div className="glass-strong rounded-2xl p-4 overflow-x-auto">
          <table className="w-full text-sm" aria-label={t('admin.online_users')}>
            <thead>
              <tr className="border-b border-border/60 text-left text-muted-foreground">
                <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.name')}</th>
                <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.email')}</th>
                <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.status')}</th>
                <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.last_seen')}</th>
                <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.sessions')}</th>
                <th scope="col" className="pb-3 pr-4 font-medium glass-text">{t('admin.ip_address')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {users.map(user => (
                <tr key={user.user_id} className="group">
                  <td className="py-3 pr-4 text-foreground font-medium glass-text">{user.name}</td>
                  <td className="py-3 pr-4 text-foreground glass-text">{user.email}</td>
                  <td className="py-3 pr-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={cn(
                          'size-2 rounded-full',
                          user.is_online ? 'bg-green-500' : 'bg-gray-400',
                        )}
                      />
                      <span className="text-xs text-muted-foreground glass-text">
                        {user.is_online ? t('admin.online') : t('admin.offline')}
                      </span>
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-muted-foreground text-xs glass-text">
                    {user.last_seen ? new Date(user.last_seen).toLocaleString(getIntlLocale(language)) : '—'}
                  </td>
                  <td className="py-3 pr-4 text-foreground glass-text">{user.session_count}</td>
                  <td className="py-3 pr-4 text-muted-foreground text-xs glass-text">{user.ip_address ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <TabEmptyState
          icon={Users}
          title={t('admin.no_users')}
          description={t('admin.no_users_desc')}
        />
      )}
    </div>
  )
}
