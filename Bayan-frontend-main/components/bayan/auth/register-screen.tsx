'use client'

import { useState } from 'react'
import { Building2, Lock, Mail, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthBrand, AuthLayout } from '@/components/bayan/auth/auth-layout'
import { PasswordStrength } from '@/components/bayan/auth/password-strength'
import { useLanguage } from '@/lib/hooks/use-language'

export interface RegisterValues {
  name: string
  email: string
  password: string
  confirmPassword: string
  tenantName: string
}

export interface RegisterScreenProps {
  values: RegisterValues
  onChange: (field: keyof RegisterValues, value: string) => void
  onSubmit: () => void
  onGoToLogin: () => void
  loading?: boolean
  errors?: Partial<Record<keyof RegisterValues, string>>
}

export function RegisterScreen({
  values,
  onChange,
  onSubmit,
  onGoToLogin,
  loading = false,
  errors = {},
}: RegisterScreenProps) {
  const { t } = useLanguage()
  const [passwordValid, setPasswordValid] = useState(false)
  // T4.2: server is the authority on password rules; no client-side min-length gate
  const canSubmit = !!values.password && passwordValid
  return (
    <AuthLayout>
      <div className="rounded-3xl border border-glass-border bg-glass p-8 shadow-xl shadow-black/5 backdrop-blur-xl">
        <AuthBrand subtitle={t('auth.register_subtitle')} />

        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (canSubmit) onSubmit()
          }}
        >
          <Input
            label={t('auth.name')}
            placeholder={t('auth.name_placeholder')}
            icon={<User className="size-4" />}
            value={values.name}
            error={errors.name}
            onChange={(e) => onChange('name', e.target.value)}
          />

          <Input
            label={t('auth.tenant_name')}
            placeholder={t('auth.tenant_placeholder')}
            icon={<Building2 className="size-4" />}
            value={values.tenantName}
            error={errors.tenantName}
            onChange={(e) => onChange('tenantName', e.target.value)}
          />

          <Input
            label={t('auth.email')}
            type="email"
            inputMode="email"
            dir="ltr"
            placeholder="name@example.com"
            icon={<Mail className="size-4" />}
            value={values.email}
            error={errors.email}
            onChange={(e) => onChange('email', e.target.value)}
          />

          <div className="flex flex-col gap-2">
            <Input
              label={t('auth.password')}
              type="password"
              placeholder={t('auth.password_create_placeholder')}
              icon={<Lock className="size-4" />}
              value={values.password}
              error={errors.password}
              onChange={(e) => onChange('password', e.target.value)}
            />
            <PasswordStrength password={values.password} minScore={0} onValidChange={setPasswordValid} />
          </div>

          <Input
            label={t('auth.confirm_password')}
            type="password"
            placeholder={t('auth.confirm_password_placeholder')}
            icon={<Lock className="size-4" />}
            value={values.confirmPassword}
            error={errors.confirmPassword}
            onChange={(e) => onChange('confirmPassword', e.target.value)}
          />

          <Button type="submit" variant="primary" size="lg" className="mt-1 w-full" loading={loading} disabled={!canSubmit}>
            {t('auth.register')}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {t('auth.has_account')}{' '}
          <button
            type="button"
            onClick={onGoToLogin}
            className="font-semibold text-primary transition-colors hover:text-primary/80"
          >
            {t('auth.login')}
          </button>
        </p>
      </div>
    </AuthLayout>
  )
}
