'use client'

import { Lock, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthBrand, AuthLayout } from '@/components/bayan/auth/auth-layout'
import { useLanguage } from '@/lib/hooks/use-language'

export interface LoginScreenProps {
  email: string
  password: string
  onEmailChange: (value: string) => void
  onPasswordChange: (value: string) => void
  onSubmit: () => void
  onForgotPassword: () => void
  onGoToRegister: () => void
  loading?: boolean
  emailError?: string
  passwordError?: string
}

export function LoginScreen({
  email,
  password,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  onForgotPassword,
  onGoToRegister,
  loading = false,
  emailError,
  passwordError,
}: LoginScreenProps) {
  const { t } = useLanguage()
  return (
    <AuthLayout>
      <div className="rounded-3xl border border-glass-border bg-glass p-8 shadow-xl shadow-black/5 backdrop-blur-xl">
        <AuthBrand subtitle={t('auth.login_subtitle')} />

        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            onSubmit()
          }}
        >
          <Input
            label={t('auth.email')}
            type="email"
            inputMode="email"
            dir="ltr"
            placeholder="name@example.com"
            icon={<Mail className="size-4" />}
            value={email}
            error={emailError}
            onChange={(e) => onEmailChange(e.target.value)}
          />

          <div className="flex flex-col gap-1.5">
            <Input
              label={t('auth.password')}
              type="password"
              placeholder={t('auth.password_placeholder')}
              icon={<Lock className="size-4" />}
              value={password}
              error={passwordError}
              onChange={(e) => onPasswordChange(e.target.value)}
            />
            <button
              type="button"
              onClick={onForgotPassword}
              className="self-start text-xs font-medium text-primary transition-colors hover:text-primary/80"
            >
              {t('auth.forgot_password')}
            </button>
          </div>

          <Button type="submit" variant="primary" size="lg" className="mt-1 w-full" loading={loading}>
            {t('auth.login')}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {t('auth.no_account')}{' '}
          <button
            type="button"
            onClick={onGoToRegister}
            className="font-semibold text-primary transition-colors hover:text-primary/80"
          >
            {t('auth.register')}
          </button>
        </p>
      </div>
    </AuthLayout>
  )
}
