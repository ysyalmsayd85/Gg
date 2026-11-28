'use client'

import { useLanguage } from '@/lib/hooks/use-language'

export function FeatureDisabled() {
  const { t } = useLanguage()
  return (
    <main className="flex min-h-screen items-center justify-center">
      <p className="text-muted-foreground">{t('common.feature_disabled')}</p>
    </main>
  )
}
