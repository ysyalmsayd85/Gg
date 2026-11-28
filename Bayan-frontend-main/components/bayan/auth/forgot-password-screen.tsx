'use client'

import { useState } from 'react'
import { Mail, ArrowLeft, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { AuthBrand, AuthLayout } from '@/components/bayan/auth/auth-layout'
import { useLanguage } from '@/lib/hooks/use-language'

export interface ForgotPasswordScreenProps {
  onSubmit: (email: string) => Promise<{ success: boolean; error?: string }>
  onBack: () => void
}

export function ForgotPasswordScreen({ onSubmit, onBack }: ForgotPasswordScreenProps) {
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | undefined>()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(undefined)
    try {
      // T4.2: the handler surfaces the real API error message
      const result = await onSubmit(email)
      if (result.success) {
        setSent(true)
      } else {
        setError(result.error || t('auth.error_generic'))
      }
    } catch {
      setError(t('auth.error_generic'))
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <AuthLayout>
        <div className="rounded-3xl border border-glass-border bg-glass p-8 shadow-xl shadow-black/5 backdrop-blur-xl">
          <AuthBrand subtitle={t('auth.forgot_password')} />
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-secondary/15 text-secondary">
              <Check className="size-7" />
            </div>
            <p className="text-sm text-muted-foreground">{t('auth.reset_email_sent', { email })}</p>
            <Button type="button" variant="primary" size="lg" className="mt-2 w-full" onClick={onBack}>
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
        <AuthBrand subtitle={t('auth.forgot_password')} />
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <Input
            label={t('auth.email')}
            type="email"
            inputMode="email"
            dir="ltr"
            placeholder="name@example.com"
            icon={<Mail className="size-4" />}
            value={email}
            error={error}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit" variant="primary" size="lg" className="mt-1 w-full" loading={loading}>
            {t('auth.send_reset_link')}
          </Button>
        </form>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 flex w-full items-center justify-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {t('auth.back_to_login')}
        </button>
      </div>
    </AuthLayout>
  )
}
