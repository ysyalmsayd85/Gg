'use client'

import { Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AuthBrand, AuthLayout } from '@/components/bayan/auth/auth-layout'
import { GoogleIcon } from '@/components/bayan/auth/google-icon'
import { TelegramLoginButton } from '@/components/bayan/auth/telegram-login-button'
import type { TelegramLoginPayload } from '@/lib/api/auth'
import { useLanguage } from '@/lib/hooks/use-language'
import {
  LanguagePicker,
  type LanguageOption,
} from '@/components/bayan/auth/language-picker'

export interface WelcomeScreenProps {
  languages: LanguageOption[]
  language: string
  onLanguageChange: (code: string) => void
  onContinueWithGoogle: () => void
  onContinueWithEmail: () => void
  telegram?: {
    botUsername: string
    onAuth: (payload: TelegramLoginPayload) => void
  }
  googleLoading?: boolean
  /** FP-7.4: when NEXT_PUBLIC_GOOGLE_CLIENT_ID is unset, Google login cannot
   *  work — show a disabled notice instead of a clickable, doomed button. */
  googleAvailable?: boolean
}

export function WelcomeScreen({
  languages,
  language,
  onLanguageChange,
  onContinueWithGoogle,
  onContinueWithEmail,
  telegram,
  googleLoading = false,
  googleAvailable = true,
}: WelcomeScreenProps) {
  const { t } = useLanguage()
  return (
    <AuthLayout
      topSlot={
        <LanguagePicker languages={languages} value={language} onChange={onLanguageChange} />
      }
    >
      <div className="rounded-3xl border border-glass-border bg-glass p-8 shadow-xl shadow-black/5 backdrop-blur-xl">
        <AuthBrand />

        <div className="flex flex-col gap-3">
          {googleAvailable ? (
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              loading={googleLoading}
              onClick={onContinueWithGoogle}
              iconStart={<GoogleIcon className="size-5" />}
            >
              {t('auth.continue_with_google')}
            </Button>
          ) : (
            <Button
              variant="outline"
              size="lg"
              className="w-full"
              disabled
              iconStart={<GoogleIcon className="size-5 opacity-50" />}
              aria-disabled="true"
            >
              {t('auth.google_unavailable')}
            </Button>
          )}

          <Button
            variant="outline"
            size="lg"
            className="w-full"
            onClick={onContinueWithEmail}
            iconStart={<Mail className="size-5" />}
          >
            {t('auth.continue_with_email')}
          </Button>

          {telegram && (
            <TelegramLoginButton
              botUsername={telegram.botUsername}
              onAuth={telegram.onAuth}
            />
          )}
        </div>

        <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
          {t('auth.terms_notice')}
        </p>
      </div>
    </AuthLayout>
  )
}
