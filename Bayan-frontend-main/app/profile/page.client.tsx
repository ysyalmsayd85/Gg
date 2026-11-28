'use client'

import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { BookMarked, Bell, Flame, CheckCircle2 } from 'lucide-react'
import { ProfileScreen } from '@/components/profile/profile-screen'
import { SettingsScreen } from '@/components/profile/settings-screen'
import { SessionsScreen } from '@/components/profile/sessions-screen'
import { ApiKeysScreen } from '@/components/profile/api-keys-screen'
import { NotificationsScreen } from '@/components/notifications/notifications-screen'
import { LoginHistoryScreen } from '@/components/profile/login-history-screen'
import { PreferencesScreen } from '@/components/profile/preferences-screen'
import { NotificationBadge } from '@/components/notifications/notification-badge'
import { StreakBadge } from '@/components/gamification/streak-badge'
import { ConfettiBurst } from '@/components/gamification/confetti-burst'
import { ProgressRing } from '@/components/gamification/progress-ring'
import { AchievementCard } from '@/components/gamification/achievement-card'
import { useProfile } from '@/lib/hooks/use-profile'
import { useNotifications } from '@/lib/hooks/use-notifications'
import { useInstallPrompt } from '@/lib/hooks/use-install-prompt'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'
import { useGamification } from '@/lib/hooks/use-gamification'
import { isCheckedInToday } from '@/lib/utils/gamification-day'
import { useAuthStore } from '@/lib/stores/auth-store'
import { gamificationApi, type DailyCheckin } from '@/lib/api/gamification'
import { isFeatureEnabled } from '@/lib/feature-flags'
import apiClient from '@/lib/api/client'
import { accountApi, type LoginHistoryEntry } from '@/lib/api/account'
import { ApiError } from '@/lib/types/api'
import { cn } from '@/lib/utils'

type Screen = 'profile' | 'settings' | 'sessions' | 'api-keys' | 'notifications' | 'login-history' | 'preferences'

function FeatureDisabledScreen({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage()
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <p className="text-muted-foreground">{t('common.feature_disabled')}</p>
      <button type="button" onClick={onBack} className="mt-4 text-sm text-primary underline">
        {t('common.back')}
      </button>
    </div>
  )
}

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )
}

export default function Page() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { isAuthenticated, isInitialized } = useAuthStore()
  const initialScreen = (searchParams.get('screen') as Screen) || 'profile'
  const [screen, setScreen] = useState<Screen>(initialScreen)
  const { t, language } = useLanguage()

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace('/auth')
    }
  }, [isInitialized, isAuthenticated, router])

  // Sync screen state to URL
  useEffect(() => {
    const url = new URL(window.location.href)
    if (screen === 'profile') {
      url.searchParams.delete('screen')
    } else {
      url.searchParams.set('screen', screen)
    }
    window.history.replaceState(null, '', url.toString())
  }, [screen])

  const profile = useProfile()
  const notificationsData = useNotifications()
  const gamificationEnabled = isFeatureEnabled('GAMIFICATION')
  const gamification = useGamification()
  const [showConfetti, setShowConfetti] = useState(false)
  const [justCheckedIn, setJustCheckedIn] = useState(false)
  const [recentCheckins, setRecentCheckins] = useState<DailyCheckin[]>([])

  // The server is the authority on whether today's check-in is already spent
  // (`last_active_date`); a duplicate returns 409 CONFLICT. Deriving the
  // locked state from it — rather than from the transient `justCheckedIn`
  // local state — keeps the button honest after a reload, instead of
  // re-enabling a check-in that can only fail.
  //
  // The day boundary must be UTC, not the browser's local day: the backend
  // keys the daily check-in on UTC, so comparing against a local calendar
  // date disagrees with the server for every user whose local date has
  // already rolled over (e.g. 23:18 UTC is already "tomorrow" in Riyadh),
  // which re-enables a check-in that can only 409.
  const checkedInToday = useMemo(
    () => isCheckedInToday(gamification.state?.last_active_date),
    [gamification.state?.last_active_date],
  )

  const showCheckedIn = justCheckedIn || checkedInToday

  useEffect(() => {
    if (!gamificationEnabled) return
    let cancelled = false
    gamificationApi.getCheckins({ limit: 7 })
      .then((res) => {
        if (!cancelled) setRecentCheckins(res.data.checkins)
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [gamificationEnabled])

  const handleCheckin = useCallback(async () => {
    const result = await gamification.checkin()
    if (result) {
      setJustCheckedIn(true)
      if (result.new_achievements.length > 0) {
        setShowConfetti(true)
        setTimeout(() => setShowConfetti(false), 1500)
      }
      setTimeout(() => setJustCheckedIn(false), 2000)
      return
    }
    // The backend answers a duplicate same-day check-in with 409 CONFLICT.
    // Swallowing it left the button looking actionable while nothing happened,
    // so report the failure instead of failing silently.
    const message =
      gamification.error || t('gamification.check_in_failed')
    const event = new CustomEvent('app:toast', {
      detail: { type: 'error', message },
    })
    window.dispatchEvent(event)
  }, [gamification.checkin, gamification.error, t])

  const installPrompt = useInstallPrompt()
  const [exporting, setExporting] = useState(false)
  const [loginHistory, setLoginHistory] = useState<LoginHistoryEntry[]>([])
  const loginHistoryLoaded = useRef(false)

  const handleExportData = useCallback(async () => {
    // `/auth/export-data` is rate limited to 3/hour per user, so a second click
    // while the first request is still in flight would burn the budget and
    // return 429. `exporting` was previously write-only; it gates re-entry here.
    if (exporting) return
    setExporting(true)
    try {
      const response = await apiClient.post<Blob>('/auth/export-data', null, {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(response.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `bayan-export-${new Date().toISOString().split('T')[0]}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch {
      const event = new CustomEvent('app:toast', { detail: { type: 'error', message: t('profile.export_error') } })
      window.dispatchEvent(event)
    } finally {
      setExporting(false)
    }
  }, [t, exporting])

  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleEditAvatar = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleAvatarFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const res = await accountApi.uploadAvatar(file)
      await profile.updateProfile({ avatar_url: res.data.avatar_url })
      const event = new CustomEvent('app:toast', { detail: { type: 'success', message: t('profile.avatar_updated') } })
      window.dispatchEvent(event)
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t('profile.avatar_upload_error')
      const event = new CustomEvent('app:toast', { detail: { type: 'error', message: msg } })
      window.dispatchEvent(event)
    }
    if (e.target) e.target.value = ''
  }, [profile.updateProfile, t])

  useEffect(() => {
    if (screen === 'login-history' && !loginHistoryLoaded.current) {
      loginHistoryLoaded.current = true
      accountApi.getLoginHistory()
        .then((res) => setLoginHistory(res.data.entries || []))
        .catch(() => {})
    }
  }, [screen])

  if (!isInitialized || !isAuthenticated) {
    return <Spinner />
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleAvatarFile}
      />
      {/* ambient brand background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          backgroundImage: `
            radial-gradient(ellipse 500px 500px at calc(100% - 64px) 64px, color-mix(in oklch, var(--primary) 25%, transparent) 0%, transparent 60%),
            radial-gradient(ellipse 500px 500px at 64px 33.33%, color-mix(in oklch, var(--secondary) 25%, transparent) 0%, transparent 60%)
          `,
        }}
      />

      {profile.error && (
        <div className="border-b border-destructive/30 bg-destructive/5 px-4 py-2 text-center text-sm text-destructive">
          {profile.error}
        </div>
      )}

      {/* top brand bar */}
      <div className="sticky top-0 z-20 border-b border-border/60 glass-strong">
        <div className="mx-auto flex max-w-4xl items-center gap-2.5 px-4 py-3.5 sm:px-6">
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <BookMarked className="size-5" />
          </span>
          <div className="flex-1">
            <p className="font-heading text-base font-extrabold leading-none text-foreground">
              {t('common.app_name')}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t('profile.profile_subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setScreen('notifications')}
            aria-label={t('notifications.title')}
            className="relative flex size-9 items-center justify-center rounded-full glass text-foreground transition-colors hover:bg-accent"
          >
            <Bell className="size-5" />
            <NotificationBadge count={notificationsData.unreadCount} />
          </button>
        </div>
      </div>

      {gamificationEnabled && gamification.state && (
        <div className="mx-auto max-w-4xl px-4 pt-4 sm:px-6">
          <div className="relative">
            {showConfetti && <ConfettiBurst />}
            <div className="flex items-center gap-3">
              <StreakBadge days={gamification.state.current_streak} className="flex-1" />
              <button
                type="button"
                onClick={handleCheckin}
                disabled={gamification.checkinLoading || showCheckedIn}
                aria-disabled={gamification.checkinLoading || showCheckedIn}
                className={cn(
                  'flex items-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold transition-all duration-200',
                  showCheckedIn
                    ? 'bg-secondary text-secondary-foreground'
                    : 'bg-primary text-primary-foreground hover:brightness-110 active:scale-[0.97]',
                  (gamification.checkinLoading || showCheckedIn) && 'opacity-70',
                )}
              >
                {showCheckedIn ? (
                  <>
                    <CheckCircle2 className="size-4" />
                    {t('gamification.checked_in') || 'Checked in!'}
                  </>
                ) : gamification.checkinLoading ? (
                  <div className="size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                ) : (
                  <>
                    <Flame className="size-4" />
                    {t('gamification.check_in') || 'Check in'}
                  </>
                )}
              </button>
            </div>
            {gamification.state.total_points > 0 && (
              <p className="mt-2 text-center text-xs text-muted-foreground">
                {t('gamification.total_points', { points: gamification.state.total_points }) || `${gamification.state.total_points} points`}
              </p>
            )}
            {recentCheckins.length > 0 && (
              <div className="mt-3 flex flex-col gap-1.5">
                <p className="text-xs font-semibold text-muted-foreground text-center">
                  {t('gamification.recent_checkins') || 'Recent Check-ins'}
                </p>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {recentCheckins.map((c) => (
                    <span
                      key={c.id}
                      // text-secondary on bg-secondary/10 measured 2.87:1 at
                      // 10px (WCAG AA needs 4.5:1). Use the foreground token on
                      // the same tint so the badge stays legible.
                      className="rounded-full bg-secondary/10 px-2.5 py-0.5 text-[10px] font-semibold text-foreground"
                    >
                      {new Date(c.checkin_date).toLocaleDateString(getIntlLocale(language))} +{c.points_earned}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex justify-center">
            <ProgressRing
              value={gamification.state.total_points}
              max={1000}
              sublabel={t('gamification.total_points', { points: gamification.state.total_points }) || 'points'}
            />
          </div>

          {gamification.achievements.length > 0 && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {gamification.achievements.map((ach) => (
                <AchievementCard
                  key={ach.key}
                  achievement={{
                    id: ach.key,
                    icon: ach.icon ?? 'trophy',
                    name: ach.title,
                    description: ach.description,
                    unlocked: ach.earned,
                    progress: ach.earned ? 1 : 0,
                    total: 1,
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {gamificationEnabled && !gamification.state && gamification.error && !gamification.loading && (
        <div className="mx-auto max-w-4xl px-4 pt-4 sm:px-6">
          <div className="rounded-2xl border border-border/40 bg-secondary/5 px-4 py-3 text-center">
            <p className="text-sm text-muted-foreground">{t('gamification.load_error')}</p>
            <button
              type="button"
              onClick={() => gamification.refresh()}
              className="mt-2 text-xs font-semibold text-primary hover:underline"
            >
              {t('common.retry')}
            </button>
          </div>
        </div>
      )}

      <div className="px-4 py-6 sm:px-6 sm:py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={screen}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            {screen === 'profile' && (
              <ProfileScreen
                user={profile.user ?? undefined}
                stats={profile.stats}
                activities={profile.activities}
                onOpenSettings={() => setScreen('settings')}
                onOpenSessions={() => setScreen('sessions')}
                onEditProfile={() => setScreen('settings')}
                onOpenLoginHistory={() => setScreen('login-history')}
                onOpenPreferences={() => setScreen('preferences')}
              />
            )}
            {screen === 'settings' && (
              <SettingsScreen
                onBack={() => setScreen('profile')}
                onDeleteAccount={profile.deleteAccount}
                onOpenApiKeys={() => setScreen('api-keys')}
                onExportData={handleExportData}
                onInstallApp={installPrompt.canInstall ? installPrompt.install : undefined}
                user={profile.user ?? undefined}
                updateProfile={profile.updateProfile}
                onEditAvatar={handleEditAvatar}
              />
            )}
            {screen === 'sessions' && (
              isFeatureEnabled('PROFILE_EXTENDED') ? (
                <SessionsScreen
                  sessions={profile.sessions}
                  loading={profile.loading}
                  error={profile.error}
                  onBack={() => setScreen('profile')}
                  onRevokeSession={profile.revokeSession}
                  onRevokeAllSessions={profile.revokeAllSessions}
                />
              ) : (
                <FeatureDisabledScreen onBack={() => setScreen('profile')} />
              )
            )}
            {screen === 'api-keys' && (
              isFeatureEnabled('PROFILE_EXTENDED') ? (
                <ApiKeysScreen
                  onBack={() => setScreen('settings')}
                />
              ) : (
                <FeatureDisabledScreen onBack={() => setScreen('settings')} />
              )
            )}
            {screen === 'notifications' && (
              isFeatureEnabled('NOTIFICATIONS') ? (
                <NotificationsScreen
                  notifications={notificationsData.notifications}
                  onBack={() => setScreen('profile')}
                  onMarkRead={notificationsData.markAsRead}
                  onMarkAllRead={notificationsData.markAllAsRead}
                  onDismiss={notificationsData.dismissNotification}
                />
              ) : (
                <FeatureDisabledScreen onBack={() => setScreen('profile')} />
              )
            )}
            {screen === 'login-history' && (
              isFeatureEnabled('PROFILE_EXTENDED') ? (
                <LoginHistoryScreen
                  onBack={() => setScreen('profile')}
                  entries={loginHistory}
                />
              ) : (
                <FeatureDisabledScreen onBack={() => setScreen('profile')} />
              )
            )}
            {screen === 'preferences' && (
              isFeatureEnabled('PROFILE_EXTENDED') ? (
                <PreferencesScreen
                  onBack={() => setScreen('profile')}
                />
              ) : (
                <FeatureDisabledScreen onBack={() => setScreen('profile')} />
              )
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </main>
  )
}
