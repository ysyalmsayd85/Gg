'use client'

import Image from 'next/image'
import { BadgeCheck, Camera, CalendarDays, Mail, Pencil, Crown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/lib/hooks/use-language'
import { useSubscription } from '@/lib/hooks/use-subscription'
import type { UserProfile } from '@/lib/types/profile'

interface ProfileHeaderProps {
  user: UserProfile | null | undefined
  onEditProfile?: () => void
  onEditAvatar?: () => void
}

export function ProfileHeader({
  user,
  onEditProfile,
  onEditAvatar,
}: ProfileHeaderProps) {
  const { t } = useLanguage()
  const { tier, isPaid } = useSubscription()
  if (!user) {
    return (
      <header className="glass-strong relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col items-center gap-4 py-8 text-center">
          <div className="size-28 animate-pulse rounded-full bg-muted sm:size-32" />
          <div className="h-6 w-48 animate-pulse rounded bg-muted" />
          <div className="h-4 w-64 animate-pulse rounded bg-muted" />
        </div>
      </header>
    )
  }
  return (
    <header className="glass-strong relative overflow-hidden rounded-3xl p-6 sm:p-8">
      {/* decorative brand glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-20 size-56 rounded-full"
        style={{ background: 'radial-gradient(ellipse 200px 200px at 50% 50%, color-mix(in oklch, var(--primary) 30%, transparent) 0%, transparent 60%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-10 size-56 rounded-full"
        style={{ background: 'radial-gradient(ellipse 200px 200px at 50% 50%, color-mix(in oklch, var(--secondary) 30%, transparent) 0%, transparent 60%)' }}
      />

      <div className="relative flex flex-col items-center gap-6 text-center sm:flex-row sm:items-center sm:text-right">
        {/* Avatar with editable UI */}
        <div className="relative shrink-0">
          <div className="size-28 overflow-hidden rounded-full ring-4 ring-card shadow-lg sm:size-32">
            <Image
              src={user.avatarUrl || '/placeholder.svg'}
              alt={t('profile.avatar_alt', { name: user.name })}
              width={128}
              height={128}
              className="size-full object-cover"
              priority
            />
          </div>
          <button
            type="button"
            onClick={onEditAvatar}
            aria-label={t('profile.edit_avatar')}
            className="absolute bottom-1 left-1 flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md ring-2 ring-card transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Camera className="size-4" />
          </button>
        </div>

        {/* Identity */}
        <div className="flex min-w-0 flex-1 flex-col items-center gap-2 sm:items-start">
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-2xl font-extrabold leading-tight text-foreground glass-text-strong text-balance sm:text-3xl">
              {user.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-muted-foreground sm:justify-start">
            <Mail className="size-4 shrink-0" />
            <span className="text-sm" dir="ltr">
              {user.email}
            </span>
            {user.emailVerified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary/15 px-2 py-0.5 text-xs font-semibold text-secondary">
                <BadgeCheck className="size-3.5" />
                {t('profile.verified_badge')}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${isPaid ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
              {isPaid && <Crown className="size-3" />}
              {t('billing.tier_label', { tier: tier || user.membership || 'Free' })}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays className="size-3.5" />
              {user.joinDate}
            </span>
          </div>
        </div>

        {/* Edit profile */}
        <div className="w-full sm:w-auto">
          <Button
            onClick={onEditProfile}
            className="w-full gap-2 rounded-xl sm:w-auto"
          >
            <Pencil className="size-4" />
            {t('profile.edit_profile')}
          </Button>
        </div>
      </div>
    </header>
  )
}
