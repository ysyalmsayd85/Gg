'use client'

import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Loader2, Lock } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { Input } from '@/components/ui/input'

interface Props {
  show?: boolean
  onDeleteAccount?: (password: string) => Promise<void>
  onClose?: () => void
}

type DeleteStatus = 'idle' | 'loading' | 'success' | 'error'

export function AccountDangerZone({ show, onDeleteAccount, onClose }: Props) {
  const { t } = useLanguage()
  const [deleteStep, setDeleteStep] = useState(0)
  const [password, setPassword] = useState('')
  const [deleteStatus, setDeleteStatus] = useState<DeleteStatus>('idle')
  const [errorMessage, setErrorMessage] = useState<string | undefined>()

  useEffect(() => {
    if (show) {
      setDeleteStep(1)
      setPassword('')
      setDeleteStatus('idle')
      setErrorMessage(undefined)
    }
  }, [show])

  const visible = show && deleteStep > 0

  function handleClose() {
    setDeleteStep(0)
    onClose?.()
  }

  async function handleConfirmDelete() {
    if (!onDeleteAccount) {
      handleClose()
      return
    }
    setDeleteStatus('loading')
    setErrorMessage(undefined)
    try {
      await onDeleteAccount(password)
      setDeleteStatus('success')
      setTimeout(handleClose, 1500)
    } catch (err) {
      setDeleteStatus('error')
      setErrorMessage(
        err instanceof Error
          ? err.message
          : (t('settings.delete_error') || 'Could not delete your account. Please try again.'),
      )
    }
  }

  return (
    <>
      {visible && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('settings.delete_account')}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={(e) => { if (e.target === e.currentTarget && deleteStatus !== 'loading') handleClose() }}
          onKeyDown={(e) => { if (e.key === 'Escape' && deleteStatus !== 'loading') handleClose() }}
        >
          <div className="glass w-full max-w-sm max-h-[80vh] overflow-y-auto rounded-3xl p-6 text-center">
            {deleteStatus === 'success' ? (
              <>
                <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-secondary/10 text-secondary">
                  <CheckCircle2 className="size-7" />
                </div>
                <h3 className="font-heading text-lg font-bold text-foreground glass-text-strong">
                  {t('settings.delete_success') || 'Account deleted'}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground glass-text">
                  {t('settings.delete_success_hint') || 'Your account is being deleted'}
                </p>
              </>
            ) : deleteStep === 1 ? (
              <>
                <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <AlertTriangle className="size-7" />
                </div>
                <h3 className="font-heading text-lg font-bold text-foreground glass-text-strong">{t('settings.delete_account')}</h3>
                <p className="mt-2 text-sm text-muted-foreground glass-text">
                  {t('settings.delete_warning')}
                </p>
                <div className="mt-6 flex gap-3">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={deleteStatus === 'loading'}
                    className="flex-1 rounded-xl py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-accent disabled:opacity-50"
                  >
                    {t('settings.cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteStep(2)}
                    disabled={deleteStatus === 'loading'}
                    className="flex-1 rounded-xl bg-destructive py-2.5 text-sm font-bold text-destructive-foreground transition-colors hover:brightness-110 disabled:opacity-50"
                  >
                    {t('settings.proceed_delete')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                  <AlertTriangle className="size-7" />
                </div>
                <h3 className="font-heading text-lg font-bold text-foreground glass-text-strong">{t('settings.final_confirm')}</h3>
                <p className="mt-2 text-sm text-muted-foreground glass-text">
                  {t('settings.final_confirm_hint')}
                </p>
                <div className="mt-4 text-start">
                  <Input
                    label={t('auth.password')}
                    type="password"
                    dir="ltr"
                    placeholder={t('auth.password_placeholder')}
                    icon={<Lock className="size-4" />}
                    value={password}
                    disabled={deleteStatus === 'loading'}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                {deleteStatus === 'error' && (
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-xs font-medium text-destructive" role="alert">
                    <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                    {errorMessage}
                  </p>
                )}
                <div className="mt-6 flex gap-3">
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={deleteStatus === 'loading'}
                    className="flex-1 rounded-xl py-2.5 text-sm font-bold text-foreground transition-colors hover:bg-accent disabled:opacity-50"
                  >
                    {t('settings.undo')}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    disabled={!password || deleteStatus === 'loading'}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-destructive py-2.5 text-sm font-bold text-destructive-foreground transition-colors hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deleteStatus === 'loading' ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : null}
                    {t('settings.confirm_delete')}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
