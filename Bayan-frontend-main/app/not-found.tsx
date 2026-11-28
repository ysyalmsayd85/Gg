'use client'

import Link from 'next/link'
import { useLanguage } from '@/lib/hooks/use-language'

export default function NotFound() {
  const { t } = useLanguage()
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h2 className="text-6xl font-bold text-muted-foreground">404</h2>
      <p className="text-lg text-muted-foreground">{t('errors.not_found')}</p>
      <Link
        href="/"
        className="mt-2 rounded-full bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
      >
        {t('common.back')}
      </Link>
    </div>
  )
}
