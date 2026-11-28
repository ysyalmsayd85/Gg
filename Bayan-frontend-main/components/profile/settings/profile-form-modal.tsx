'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import { User, Camera, Save } from 'lucide-react'
import { Modal } from './shared'
import { useLanguage } from '@/lib/hooks/use-language'
import type { UserProfile } from '@/lib/types/profile'

interface Props {
  open: boolean
  type: 'name_avatar' | 'bio'
  onClose: () => void
  user?: UserProfile
  updateProfile?: (data: { name?: string; avatar_url?: string; bio?: string }) => Promise<void>
  onEditAvatar?: () => void
  showToast: (msg: string) => void
  showError: (msg: string) => void
}

export function ProfileFormModal({ open, type, onClose, user, updateProfile: updateProfileCb, onEditAvatar, showToast, showError }: Props) {
  const { t } = useLanguage()
  const [saving, setSaving] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [bio, setBio] = useState('')

  useEffect(() => {
    if (open && user) {
      setDisplayName(user.name || '')
      setBio(user.bio || '')
    }
  }, [open, user])

  const title = type === 'name_avatar' ? t('settings.name_avatar') : t('settings.bio')

  return (
    <Modal open={open} onClose={onClose} title={title}>
      {type === 'name_avatar' ? (
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="relative size-24 rounded-full bg-muted">
              <div className="flex size-full items-center justify-center text-3xl text-muted-foreground">
                {user?.avatarUrl ? (
                  <Image src={user.avatarUrl} alt="" width={96} height={96} className="size-full rounded-full object-cover" />
                ) : (
                  <User className="size-10" />
                )}
              </div>
              <button
                type="button"
                onClick={onEditAvatar}
                className="absolute -bottom-1 -left-1 flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow"
              >
                <Camera className="size-4" />
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">{t('settings.enter_name')}</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={t('settings.enter_name')}
              className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-accent"
            >
              {t('settings.cancel')}
            </button>
            <button
              type="button"
              disabled={saving || !updateProfileCb}
              onClick={async () => {
                setSaving(true)
                try {
                  if (displayName !== user?.name) {
                    await updateProfileCb?.({ name: displayName })
                  }
                  showToast(t('settings.save'))
                  onClose()
                } catch {
                  showError(t('settings.save_error'))
                } finally {
                  setSaving(false)
                }
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50"
            >
              {saving ? (
                <div className="size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
              ) : (
                <Save className="size-4" />
              )}
              {t('settings.save')}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">{t('settings.bio')}</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={t('settings.enter_bio')}
              rows={4}
              className="w-full resize-none rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-accent"
            >
              {t('settings.cancel')}
            </button>
            <button
              type="button"
              disabled={saving || !updateProfileCb}
              onClick={async () => {
                setSaving(true)
                try {
                  await updateProfileCb?.({ bio })
                  showToast(t('settings.save'))
                  onClose()
                } catch {
                  showError(t('settings.save_error'))
                } finally {
                  setSaving(false)
                }
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50"
            >
              {saving ? (
                <div className="size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
              ) : (
                <Save className="size-4" />
              )}
              {t('settings.save')}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
