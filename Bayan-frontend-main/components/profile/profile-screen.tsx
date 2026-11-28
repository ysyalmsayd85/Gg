'use client'

import { Settings, MonitorSmartphone, ChevronLeft, Clock, Sliders } from 'lucide-react'
import { ProfileHeader } from './profile-header'
import { StatsDashboard } from './stats-dashboard'
import { ActivityTimeline } from './activity-timeline'
import { useLanguage } from '@/lib/hooks/use-language'
import type {
  UserProfile,
  Stat,
  ActivityItem,
} from '@/lib/types/profile'

interface ProfileScreenProps {
  user?: UserProfile
  stats: Stat[]
  activities: ActivityItem[]
  onOpenSettings?: () => void
  onOpenSessions?: () => void
  onEditProfile?: () => void
  onOpenLoginHistory?: () => void
  onOpenPreferences?: () => void
}

function NavCard({
  icon: Icon,
  title,
  description,
  onClick,
}: {
  icon: typeof Settings
  title: string
  description: string
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group glass flex w-full items-center gap-4 rounded-2xl p-4 text-right transition-all hover:-translate-y-0.5"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-foreground">{title}</p>
        <p className="text-xs text-muted-foreground text-pretty">
          {description}
        </p>
      </div>
      <ChevronLeft className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-1" />
    </button>
  )
}

export function ProfileScreen({
  user,
  stats,
  activities,
  onOpenSettings,
  onOpenSessions,
  onEditProfile,
  onOpenLoginHistory,
  onOpenPreferences,
}: ProfileScreenProps) {
  const { t } = useLanguage()
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <ProfileHeader user={user} onEditProfile={onEditProfile} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <NavCard
          icon={Settings}
          title={t('settings.title')}
          description={t('profile.settings_description')}
          onClick={onOpenSettings}
        />
        <NavCard
          icon={MonitorSmartphone}
          title={t('profile.sessions')}
          description={t('profile.sessions_description')}
          onClick={onOpenSessions}
        />
        <NavCard
          icon={Clock}
          title={t('settings.login_history')}
          description={t('settings.login_history_subtitle')}
          onClick={onOpenLoginHistory}
        />
        <NavCard
          icon={Sliders}
          title={t('settings.preferences')}
          description={t('settings.preferences_subtitle')}
          onClick={onOpenPreferences}
        />
      </div>

      <StatsDashboard stats={stats} />

      <ActivityTimeline activities={activities} />
    </div>
  )
}
