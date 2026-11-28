'use client'

import { useState } from 'react'
import { Accessibility } from 'lucide-react'
import { useLanguage } from '@/lib/hooks/use-language'
import { SettingsSection, Row } from './shared'

export const REDUCED_MOTION_KEY = 'bayan_reduced_motion'

function applyReducedMotion(reduced: boolean) {
  if (reduced) {
    document.documentElement.setAttribute('data-reduced-motion', 'true')
  } else {
    document.documentElement.removeAttribute('data-reduced-motion')
  }
}

function ReducedMotionToggle({ showToast }: { showToast: (msg: string) => void }) {
  const { t } = useLanguage()
  const [reduced, setReduced] = useState(() => {
    if (typeof document === 'undefined') return false
    return document.documentElement.getAttribute('data-reduced-motion') === 'true'
  })

  return (
    <button
      type="button"
      onClick={() => {
        const next = !reduced
        setReduced(next)
        applyReducedMotion(next)
        try {
          localStorage.setItem(REDUCED_MOTION_KEY, next ? '1' : '0')
        } catch { /* storage unavailable */ }
        showToast(next ? t('accessibility.reduced_motion_enabled') : t('accessibility.reduced_motion_disabled'))
      }}
      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
        reduced
          ? 'border-primary bg-primary/10 text-primary'
          : 'border-input text-foreground hover:bg-accent'
      }`}
    >
      {reduced ? t('accessibility.enabled') : t('accessibility.disabled')}
    </button>
  )
}

export function AccessibilitySection({ showToast }: { showToast: (msg: string) => void }) {
  const { t } = useLanguage()

  return (
    <SettingsSection icon={Accessibility} title={t('settings.accessibility')}>
      <Row
        title={t('settings.reduced_motion')}
        description={t('settings.reduced_motion_hint')}
        control={
          <ReducedMotionToggle showToast={showToast} />
        }
      />
    </SettingsSection>
  )
}
