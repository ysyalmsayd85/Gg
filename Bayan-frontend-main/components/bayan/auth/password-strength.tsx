'use client'

import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'

export function scorePassword(password: string): number {
  if (!password) return 0
  let score = 0
  if (password.length >= 8) score++
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
  if (/\d/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++
  return Math.min(score, 4)
}

const LEVELS = [
  { key: 'auth.password_strength_very_weak', color: 'bg-destructive' },
  { key: 'auth.password_strength_weak', color: 'bg-destructive' },
  { key: 'auth.password_strength_medium', color: 'bg-accent' },
  { key: 'auth.password_strength_good', color: 'bg-secondary' },
  { key: 'auth.password_strength_strong', color: 'bg-secondary' },
]

export interface PasswordStrengthProps {
  password: string
  minScore?: number
  onValidChange?: (valid: boolean) => void
}

export function PasswordStrength({ password, minScore = 1, onValidChange }: PasswordStrengthProps) {
  const { t } = useLanguage()
  const score = scorePassword(password)
  const level = LEVELS[score]
  const valid = score >= minScore

  useEffect(() => {
    onValidChange?.(valid)
  }, [valid, onValidChange])

  if (!password) return null

  return (
    <div className="flex flex-col gap-1.5" aria-live="polite">
      <div className="flex gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <motion.div
              initial={false}
              animate={{ scaleX: i < score ? 1 : 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              style={{ transformOrigin: 'right' }}
              className={cn('h-full w-full rounded-full', level.color)}
            />
          </div>
        ))}
      </div>
      <p className="text-xs font-medium text-muted-foreground">
        {t('auth.password_strength_label')}{' '}<span className="text-foreground">{t(level.key)}</span>
      </p>
    </div>
  )
}
