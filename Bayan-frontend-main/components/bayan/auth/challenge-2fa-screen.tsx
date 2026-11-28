'use client'

import { useState, useCallback } from 'react'
import { ShieldAlert, ArrowLeft } from 'lucide-react'
import { OtpInput } from '@/components/bayan/auth/otp-input'
import { useLanguage } from '@/lib/hooks/use-language'

interface Challenge2faScreenProps {
  userEmail: string
  onVerify: (code: string) => Promise<boolean>
  onBack: () => void
  loading?: boolean
  error?: string
}

export function Challenge2faScreen({
  userEmail,
  onVerify,
  onBack,
  loading,
  error,
}: Challenge2faScreenProps) {
  const { t } = useLanguage()
  const [code, setCode] = useState('')

  const handleVerify = useCallback(async () => {
    if (code.length !== 6) return
    await onVerify(code)
  }, [code, onVerify])

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex size-9 items-center justify-center rounded-xl glass text-foreground transition-colors hover:bg-accent"
          >
            <ArrowLeft className="size-5" />
          </button>
          <div className="grid size-10 place-items-center rounded-xl bg-primary/10">
            <ShieldAlert className="size-5 text-primary" />
          </div>
        </div>

        <div>
          <h1 className="font-heading text-2xl font-bold text-foreground">
            {t('auth.2fa_title')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('auth.2fa_description', { email: userEmail })}
          </p>
        </div>

        <div>
          <OtpInput value={code} onChange={setCode} length={6} />
        </div>

        {error && (
          <p className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={handleVerify}
          disabled={loading || code.length !== 6}
          className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? t('common.loading') : t('auth.verify')}
        </button>
      </div>
    </div>
  )
}
