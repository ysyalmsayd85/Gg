'use client'

import { MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AuthLayout } from '@/components/bayan/auth/auth-layout'
import { OtpInput } from '@/components/bayan/auth/otp-input'
import { useLanguage } from '@/lib/hooks/use-language'

export interface VerifyEmailScreenProps {
  email: string
  code: string
  onCodeChange: (value: string) => void
  onSubmit: () => void
  onResend: () => void
  /** seconds remaining before resend is allowed; 0 or less enables the link */
  resendIn: number
  loading?: boolean
  error?: string
  length?: number
}

function formatTimer(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function VerifyEmailScreen({
  email,
  code,
  onCodeChange,
  onSubmit,
  onResend,
  resendIn,
  loading = false,
  error,
  length = 6,
}: VerifyEmailScreenProps) {
  const { t } = useLanguage()
  const canResend = resendIn <= 0
  const complete = code.length === length

  return (
    <AuthLayout>
      <div className="rounded-3xl border border-glass-border bg-glass p-8 shadow-xl shadow-black/5 backdrop-blur-xl">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex size-16 items-center justify-center rounded-3xl bg-secondary/15 text-secondary">
            <MailCheck className="size-8" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-foreground">{t('auth.verify_email')}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {t('auth.verify_code_sent', { length })}
          </p>
          <p className="mt-0.5 text-sm font-semibold text-foreground" dir="ltr">
            {email}
          </p>
        </div>

        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault()
            onSubmit()
          }}
        >
          <OtpInput length={length} value={code} onChange={onCodeChange} error={Boolean(error)} />

          {error && (
            <p className="text-center text-xs font-medium text-destructive">{error}</p>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            loading={loading}
            disabled={!complete}
          >
            {t('auth.verify_email')}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm text-muted-foreground">
          {canResend ? (
            <button
              type="button"
              onClick={onResend}
              className="font-semibold text-primary transition-colors hover:text-primary/80"
            >
              {t('auth.resend_code')}
            </button>
          ) : (
            <span>
              {t('auth.resend_timer')}{' '}
              <span className="font-semibold text-foreground" dir="ltr">
                {formatTimer(resendIn)}
              </span>
            </span>
          )}
        </div>
      </div>
    </AuthLayout>
  )
}
