'use client'

import { useState } from 'react'
import { Lock, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthBrand, AuthLayout } from '@/components/bayan/auth/auth-layout'
import { useLanguage } from '@/lib/hooks/use-language'

export interface ResetPasswordScreenProps {
  token: string
  onSubmit: (token: string, newPassword: string) => Promise<{ success: boolean; error?: string }>
  onBackToLogin: () => void
}

export function ResetPasswordScreen({ token, onSubmit, onBackToLogin }: ResetPasswordScreenProps) {
  const { t } = useLanguage()
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | undefined>()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirmPassword) {
      setError(t('auth.passwords_dont_match'))
      return
    }
    // T4.2: no client-side min-length hard block — the server is the
    // authority on password rules and its error surfaces via result.error.
    setLoading(true)
    setError(undefined)
    try {
      // T4.2: the handler surfaces the real API error message
      const result = await onSubmit(token, newPassword)
      if (result.success) {
        setDone(true)
      } else {
        setError(result.error || t('auth.error_generic'))
      }
    } catch {
      setError(t('auth.error_generic'))
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <AuthLayout>
        <div className="rounded-3xl border border-glass-border bg-glass p-8 shadow-xl shadow-black/5 backdrop-blur-xl">
          <AuthBrand subtitle={t('auth.password_reset_title')} />
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-secondary/15 text-secondary">
              <Check className="size-7" />
            </div>
            <p className="text-sm text-muted-foreground">{t('auth.password_reset_done')}</p>
            <Button type="button" variant="primary" size="lg" className="mt-2 w-full" onClick={onBackToLogin}>
              {t('auth.back_to_login')}
            </Button>
          </div>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <div className="rounded-3xl border border-glass-border bg-glass p-8 shadow-xl shadow-black/5 backdrop-blur-xl">
        <AuthBrand subtitle={t('auth.password_reset_title')} />
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <Input
            label={t('auth.new_password')}
            type="password"
            placeholder={t('auth.password_placeholder')}
            icon={<Lock className="size-4" />}
            value={newPassword}
            error={error}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <Input
            label={t('auth.confirm_password')}
            type="password"
            placeholder={t('auth.password_placeholder')}
            icon={<Lock className="size-4" />}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
          <Button type="submit" variant="primary" size="lg" className="mt-1 w-full" loading={loading}>
            {t('auth.reset_password')}
          </Button>
        </form>
      </div>
    </AuthLayout>
  )
}
