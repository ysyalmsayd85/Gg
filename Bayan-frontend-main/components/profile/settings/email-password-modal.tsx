'use client'

import { useState } from 'react'
import { Save, Check } from 'lucide-react'
import { Modal } from './shared'
import { PasswordStrength } from '@/components/bayan/auth/password-strength'
import { accountApi } from '@/lib/api/account'
import { ApiError, ErrorCode } from '@/lib/types/api'
import { useLanguage } from '@/lib/hooks/use-language'

interface Props {
  open: boolean
  onClose: () => void
  email?: string
  showToast: (msg: string) => void
  showError: (msg: string) => void
}

export function EmailPasswordModal({ open, onClose, email: currentEmail, showToast, showError }: Props) {
  const { t } = useLanguage()
  const [saving, setSaving] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [linkEmail, setLinkEmail] = useState('')
  const [linkPassword, setLinkPassword] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [changeEmailMode, setChangeEmailMode] = useState(false)
  const [emailConfirmCode, setEmailConfirmCode] = useState('')
  const [pendingNewEmail, setPendingNewEmail] = useState('')
  const [emailPassword, setEmailPassword] = useState('')

  function handleClose() {
    setChangeEmailMode(false)
    setEmailConfirmCode('')
    setPendingNewEmail('')
    setLinkEmail('')
    setLinkPassword('')
    setEmail('')
    setEmailPassword('')
    setCurrentPassword('')
    setNewPassword('')
    onClose()
  }

  return (
    <Modal open={open} onClose={handleClose} title={changeEmailMode ? t('settings.change_email') : t('settings.email_password')}>
      <div className="space-y-4">
        {!changeEmailMode ? (
          <>
            {currentEmail ? (
              <>
                <div className="rounded-xl bg-accent/20 p-3 text-sm">
                  <p className="font-semibold text-foreground">{t('settings.current_email')}</p>
                  <p className="text-muted-foreground" dir="ltr">{currentEmail}</p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">{t('settings.new_email')}</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('settings.new_email_placeholder')}
                    className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">{t('settings.current_password')}</label>
                  <input
                    type="password"
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <button
                  type="button"
                  disabled={saving === 'change_email' || !email || !emailPassword}
                  onClick={async () => {
                    setSaving('change_email')
                    try {
                      await accountApi.changeEmail({ new_email: email, current_password: emailPassword })
                      setPendingNewEmail(email)
                      setChangeEmailMode(true)
                      setEmailPassword('')
                      showToast(t('settings.verify_email_sent'))
                    } catch (err) {
                      if (err instanceof ApiError && err.code === ErrorCode.CONFLICT) {
                        showError(t('settings.email_exists'))
                      } else if (err instanceof ApiError && err.code === ErrorCode.PERMISSION_DENIED) {
                        showError(t('settings.wrong_password'))
                      } else {
                        showError(t('settings.save_error'))
                      }
                    } finally {
                      setSaving(null)
                    }
                  }}
                  className="w-full rounded-xl bg-primary/80 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50"
                >
                  {saving === 'change_email' ? (
                    <div className="mx-auto size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                  ) : (
                    t('settings.change_email_btn')
                  )}
                </button>
                <hr className="border-border" />
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">{t('settings.current_password')}</label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">{t('settings.new_password')}</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t('settings.new_password')}
                    className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <div className="mt-1.5">
                    <PasswordStrength password={newPassword} minScore={2} />
                  </div>
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="flex-1 rounded-xl py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-accent"
                  >
                    {t('settings.cancel')}
                  </button>
                  <button
                    type="button"
                    disabled={saving === 'change_password' || !currentPassword || !newPassword || newPassword.length < 8}
                    onClick={async () => {
                      setSaving('change_password')
                      try {
                        await accountApi.changePassword({ current_password: currentPassword, new_password: newPassword })
                        showToast(t('settings.password_changed'))
                        handleClose()
                      } catch (err) {
                        if (err instanceof ApiError && err.code === ErrorCode.PERMISSION_DENIED) {
                          showError(t('settings.wrong_password'))
                        } else {
                          showError(t('settings.save_error'))
                        }
                      } finally {
                        setSaving(null)
                      }
                    }}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50"
                  >
                    {saving === 'change_password' ? (
                      <div className="mx-auto size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                    ) : (
                      <>
                        <Save className="size-4" />
                        {t('settings.save')}
                      </>
                    )}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">{t('settings.link_email_description')}</p>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">{t('settings.email')}</label>
                  <input
                    type="email"
                    value={linkEmail}
                    onChange={(e) => setLinkEmail(e.target.value)}
                    placeholder={t('settings.new_email_placeholder')}
                    className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-muted-foreground">{t('settings.new_password')}</label>
                  <input
                    type="password"
                    value={linkPassword}
                    onChange={(e) => setLinkPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="flex-1 rounded-xl py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-accent"
                  >
                    {t('settings.cancel')}
                  </button>
                  <button
                    type="button"
                    disabled={saving === 'link_email' || !linkEmail || !linkPassword || linkPassword.length < 8}
                    onClick={async () => {
                      setSaving('link_email')
                      try {
                        await accountApi.linkEmail({ email: linkEmail, password: linkPassword })
                        showToast(t('settings.email_linked'))
                        setLinkEmail('')
                        setLinkPassword('')
                        handleClose()
                      } catch (err) {
                        if (err instanceof ApiError && err.code === ErrorCode.CONFLICT) {
                          showError(t('settings.email_exists'))
                        } else {
                          showError(t('settings.save_error'))
                        }
                      } finally {
                        setSaving(null)
                      }
                    }}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50"
                  >
                    {saving === 'link_email' ? (
                      <div className="mx-auto size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                    ) : (
                      <>
                        <Save className="size-4" />
                        {t('settings.link_email_btn')}
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {t('settings.email_confirm_hint', { email: pendingNewEmail })}
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">{t('settings.verification_code')}</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={emailConfirmCode}
                onChange={(e) => setEmailConfirmCode(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="000000"
                className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => { setChangeEmailMode(false); setEmailConfirmCode(''); setPendingNewEmail('') }}
                className="flex-1 rounded-xl py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-accent"
              >
                {t('settings.back')}
              </button>
              <button
                type="button"
                disabled={saving === 'confirm_email' || !emailConfirmCode}
                onClick={async () => {
                  setSaving('confirm_email')
                  try {
                    await accountApi.confirmEmailChange({ code: emailConfirmCode })
                    showToast(t('settings.email_changed'))
                    setEmail('')
                    setEmailConfirmCode('')
                    setChangeEmailMode(false)
                    setPendingNewEmail('')
                  } catch {
                    showError(t('settings.invalid_code'))
                  } finally {
                    setSaving(null)
                  }
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50"
              >
                {saving === 'confirm_email' ? (
                  <div className="size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                ) : (
                  <Check className="size-4" />
                )}
                {t('settings.confirm')}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
