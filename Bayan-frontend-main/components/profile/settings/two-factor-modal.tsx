'use client'

import { useEffect, useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Modal } from './shared'
import { accountApi } from '@/lib/api/account'
import { useLanguage } from '@/lib/hooks/use-language'

interface Props {
  open: boolean
  onClose: () => void
  showToast: (msg: string) => void
  showError: (msg: string) => void
}

export function TwoFactorModal({ open, onClose, showToast, showError }: Props) {
  const { t } = useLanguage()
  const [saving, setSaving] = useState<string | null>(null)
  // T4.2: null = status unknown; the real value is fetched when the modal opens
  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean | null>(null)
  const [statusError, setStatusError] = useState(false)
  const [twoFactorSetupData, setTwoFactorSetupData] = useState<{ provisioning_uri: string; recovery_codes: string[] } | null>(null)
  const [verifyCode, setVerifyCode] = useState('')
  const [disableCode, setDisableCode] = useState('')
  const [disablePassword, setDisablePassword] = useState('')
  const [codesSavedAck, setCodesSavedAck] = useState(false)

  // Fetch the authoritative server status on open so enrolled users see the
  // disable view instead of being offered setup again. No local-flag fallback:
  // the backend is the source of truth, so a fetch failure surfaces a real
  // error rather than wrongly defaulting to setup/disable.
  useEffect(() => {
    if (!open) return
    let cancelled = false
    async function loadStatus() {
      setStatusError(false)
      setTwoFactorEnabled(null)
      try {
        const res = await accountApi.get2faStatus()
        if (cancelled) return
        setTwoFactorEnabled(!!res.data?.enabled)
      } catch {
        if (!cancelled) setStatusError(true)
      }
    }
    loadStatus()
    return () => { cancelled = true }
  }, [open])

  function handleClose() {
    setTwoFactorSetupData(null)
    setVerifyCode('')
    setDisableCode('')
    setDisablePassword('')
    setCodesSavedAck(false)
    onClose()
  }

  function copyRecoveryCodes(codes: string[]) {
    navigator.clipboard?.writeText(codes.join('\n')).then(
      () => showToast(t('settings.copied')),
      () => showError(t('settings.save_error')),
    )
  }

  function downloadRecoveryCodes(codes: string[]) {
    const blob = new Blob([codes.join('\n')], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'bayan-recovery-codes.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  const statusLoading = twoFactorEnabled === null

  return (
    <Modal open={open} onClose={handleClose} title={t('settings.two_factor')}>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {t('settings.two_factor_hint')}
        </p>

        {statusError ? (
          <div className="flex flex-col items-center gap-3 rounded-xl bg-destructive/10 py-6 text-center">
            <p className="text-sm font-semibold text-destructive-foreground">{t('settings.load_error')}</p>
            <button
              type="button"
              onClick={() => {
                setStatusError(false)
                setTwoFactorEnabled(null)
                accountApi
                  .get2faStatus()
                  .then((res) => setTwoFactorEnabled(!!res.data?.enabled))
                  .catch(() => setStatusError(true))
              }}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:brightness-110"
            >
              {t('common.retry')}
            </button>
          </div>
        ) : statusLoading ? (
          <div className="flex justify-center py-6">
            <div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : !twoFactorSetupData && !twoFactorEnabled ? (
          <button
            type="button"
            disabled={saving === '2fa_setup'}
            onClick={async () => {
              setSaving('2fa_setup')
              try {
                const res = await accountApi.setup2fa()
                setTwoFactorSetupData(res.data)
              } catch {
                showError(t('settings.save_error'))
              } finally {
                setSaving(null)
              }
            }}
            className="w-full rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50"
          >
            {saving === '2fa_setup' ? (
              <div className="mx-auto size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
            ) : (
              t('settings.setup_2fa')
            )}
          </button>
        ) : twoFactorSetupData && !twoFactorEnabled ? (
          <>
            <div className="rounded-xl bg-accent/30 p-4 text-center">
              <p className="mb-2 text-sm font-semibold text-foreground">{t('settings.scan_qr')}</p>
              <div className="mx-auto mb-3 flex size-32 items-center justify-center rounded-xl bg-muted overflow-hidden">
                <QRCodeSVG
                  value={twoFactorSetupData.provisioning_uri}
                  size={128}
                  level="M"
                />
              </div>
              <p className="text-xs text-muted-foreground">{t('settings.or_enter_key')}</p>
              <code className="mt-1 block break-all rounded bg-accent/50 px-2 py-1 text-xs text-muted-foreground" dir="ltr">
                {twoFactorSetupData.provisioning_uri}
              </code>
            </div>
            {twoFactorSetupData.recovery_codes.length > 0 && (
              <div className="rounded-xl bg-amber-500/10 p-3 text-center">
                <p className="mb-2 text-xs font-bold text-amber-700">{t('settings.recovery_codes_warning')}</p>
                <div className="grid grid-cols-2 gap-1 text-xs font-mono text-amber-800" dir="ltr">
                  {twoFactorSetupData.recovery_codes.map((code, i) => (
                    <span key={i}>{code}</span>
                  ))}
                </div>
                {/* T4.2: make the codes easy to actually keep */}
                <div className="mt-2 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyRecoveryCodes(twoFactorSetupData.recovery_codes)}
                    className="flex items-center gap-1 rounded-lg bg-amber-500/20 px-2 py-1 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/30"
                  >
                    <Copy className="size-3" />
                    {t('settings.copy_recovery_codes')}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadRecoveryCodes(twoFactorSetupData.recovery_codes)}
                    className="flex items-center gap-1 rounded-lg bg-amber-500/20 px-2 py-1 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/30"
                  >
                    <Download className="size-3" />
                    {t('settings.download_recovery_codes')}
                  </button>
                </div>
                <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 text-xs text-amber-800">
                  <input
                    type="checkbox"
                    checked={codesSavedAck}
                    onChange={(e) => setCodesSavedAck(e.target.checked)}
                    className="size-3.5 accent-amber-600"
                  />
                  {t('settings.recovery_codes_saved_ack')}
                </label>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">{t('settings.enter_2fa_code')}</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="000000"
                className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <button
              type="button"
              disabled={saving === '2fa_verify' || verifyCode.length < 6 || !codesSavedAck}
              onClick={async () => {
                setSaving('2fa_verify')
                try {
                  await accountApi.verify2fa({ code: verifyCode })
                  setTwoFactorEnabled(true)
                  setTwoFactorSetupData(null)
                  setVerifyCode('')
                  showToast(t('settings.two_factor_enabled'))
                } catch {
                  showError(t('settings.invalid_code'))
                } finally {
                  setSaving(null)
                }
              }}
              className="w-full rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-50"
            >
              {saving === '2fa_verify' ? (
                <div className="mx-auto size-4 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
              ) : (
                t('settings.verify')
              )}
            </button>
          </>
        ) : (
          <>
            <div className="rounded-xl bg-secondary/10 p-3 text-center">
              <Check className="mx-auto mb-1 size-6 text-secondary" />
              <p className="text-sm font-semibold text-foreground">{t('settings.two_factor_active')}</p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">{t('settings.enter_2fa_code')}</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="000000"
                className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted-foreground">{t('settings.current_password')}</label>
              <input
                type="password"
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
            <button
              type="button"
              disabled={saving === '2fa_disable' || disableCode.length < 6 || !disablePassword}
              onClick={async () => {
                setSaving('2fa_disable')
                try {
                  await accountApi.disable2fa({ code: disableCode, password: disablePassword })
                  setTwoFactorEnabled(false)
                  setDisableCode('')
                  setDisablePassword('')
                  showToast(t('settings.two_factor_disabled'))
                } catch {
                  showError(t('settings.invalid_code'))
                } finally {
                  setSaving(null)
                }
              }}
              className="w-full rounded-xl bg-destructive py-2.5 text-sm font-bold text-destructive-foreground transition-colors hover:brightness-110 disabled:opacity-50"
            >
              {saving === '2fa_disable' ? (
                <div className="mx-auto size-4 animate-spin rounded-full border-2 border-destructive-foreground border-t-transparent" />
              ) : (
                t('settings.disable_2fa')
              )}
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}
