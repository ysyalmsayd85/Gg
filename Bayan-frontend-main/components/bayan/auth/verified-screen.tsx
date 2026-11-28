'use client'

import { MailCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AuthLayout } from '@/components/bayan/auth/auth-layout'
import { useLanguage } from '@/lib/hooks/use-language'

export interface VerifiedScreenProps {
  onContinueToLogin: () => void
  onGoHome: () => void
}

/**
 * Post-verification success screen (D5/D4-auth):
 * - an explicit, screen-reader-announced success banner instead of a blind
 *   2-second auto-redirect;
 * - an explicit "continue to login" action so the user controls exactly when
 *   they leave (and the verification `redirectTo` intent survives the login).
 */
export function VerifiedScreen({ onContinueToLogin, onGoHome }: VerifiedScreenProps) {
  const { t } = useLanguage()
  return (
    <AuthLayout>
      <div
        role="alert"
        aria-live="polite"
        className="rounded-3xl border border-glass-border bg-glass p-8 shadow-xl shadow-black/5 backdrop-blur-xl"
      >
        <div className="flex flex-col items-center text-center">
          <div className="flex size-16 items-center justify-center rounded-full bg-secondary/15 text-secondary">
            <MailCheck className="size-8" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-foreground">{t('auth.email_verified')}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {t('auth.verified_hint')}
          </p>
        </div>

        <div className="mt-8 flex flex-col gap-3">
          <Button
            type="button"
            variant="primary"
            size="lg"
            className="w-full"
            onClick={onContinueToLogin}
          >
            {t('auth.verified_continue')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full"
            onClick={onGoHome}
          >
            {t('auth.back_to_home')}
          </Button>
        </div>
      </div>
    </AuthLayout>
  )
}