'use client'

import { motion } from 'framer-motion'
import { BookOpen } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLanguage } from '@/lib/hooks/use-language'

/** RTL-aware slide-in-from-right + fade page transition */
export const authTransition = {
  initial: { opacity: 0, x: 40 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -40 },
  transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const },
}

export interface AuthLayoutProps {
  children: React.ReactNode
  /** optional slot rendered at the top (e.g. language picker) */
  topSlot?: React.ReactNode
  className?: string
}

export function AuthLayout({ children, topSlot, className }: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background px-4 py-6">
      {/* soft brand glow accents */}
      <div
        className="pointer-events-none absolute -end-24 -top-24 size-72 rounded-full"
        aria-hidden="true"
        style={{ background: 'radial-gradient(ellipse 250px 250px at 50% 50%, color-mix(in oklch, var(--primary) 25%, transparent) 0%, transparent 60%)' }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 -start-24 size-72 rounded-full"
        aria-hidden="true"
        style={{ background: 'radial-gradient(ellipse 250px 250px at 50% 50%, color-mix(in oklch, var(--secondary) 25%, transparent) 0%, transparent 60%)' }}
      />

      {topSlot && <div className="relative z-10 flex justify-start">{topSlot}</div>}

      <div className="relative z-10 flex flex-1 items-center justify-center">
        <motion.div {...authTransition} className={cn('w-full max-w-md', className)}>
          {children}
        </motion.div>
      </div>
    </div>
  )
}

export function AuthBrand({
  subtitle,
}: {
  subtitle?: string
}) {
  const { t } = useLanguage()
  return (
    <div className="mb-8 flex flex-col items-center text-center">
      <div className="flex size-16 items-center justify-center rounded-3xl bg-primary text-primary-foreground shadow-xl shadow-primary/30">
        <BookOpen className="size-8" aria-hidden="true" />
      </div>
      <h1 className="mt-4 text-3xl font-bold text-foreground">{t('common.app_name')}</h1>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{subtitle ?? t('auth.default_subtitle')}</p>
    </div>
  )
}
