'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { Download, Share, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { spring } from '@/lib/motion'
import { useLanguage } from '@/lib/hooks/use-language'
import { useInstallPrompt } from '@/lib/hooks/use-install-prompt'

export function InstallBanner() {
  const { t } = useLanguage()
  const { canInstall, canInstallIOS, install: promptInstall } = useInstallPrompt()
  const [dismissed, setDismissed] = useState(false)

  const showChromium = canInstall && !dismissed
  const showIOS = !canInstall && canInstallIOS && !dismissed

  if (!showChromium && !showIOS) return null

  const dismiss = () => {
    setDismissed(true)
    try {
      sessionStorage.setItem('bayan-install-dismissed', '1')
    } catch {
      // storage unavailable
    }
  }

  const handleInstall = async () => {
    await promptInstall()
  }

  return (
    <AnimatePresence>
      <motion.div
        key={showIOS ? 'ios-install' : 'chromium-install'}
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 80, opacity: 0 }}
        transition={spring}
        role="dialog"
        aria-label={t(showIOS ? 'common.install_ios_title' : 'common.install_title')}
        className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-border bg-card p-3 shadow-2xl sm:inset-x-auto sm:end-4"
      >
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          {showIOS ? (
            <Share className="size-6" aria-hidden="true" />
          ) : (
            <Download className="size-6" aria-hidden="true" />
          )}
        </span>
        <div className="flex-1">
          <p className="font-heading text-sm font-bold text-card-foreground">
            {t(showIOS ? 'common.install_ios_title' : 'common.install_title')}
          </p>
          <p className="text-xs text-muted-foreground">
            {t(showIOS ? 'common.install_ios_desc' : 'common.install_desc')}
          </p>
          {showIOS && (
            <span className="mt-1 flex items-center gap-1 text-xs font-medium text-primary">
              <Share className="size-3" aria-hidden="true" />
              <span>{t('common.install_ios_share')}</span>
              <span aria-hidden="true">&rarr;</span>
              <span>{t('common.install_ios_home')}</span>
            </span>
          )}
        </div>
        {showChromium && (
          <Button
            size="sm"
            onClick={handleInstall}
            className="touch-target rounded-full"
          >
            {t('common.install_button')}
          </Button>
        )}
        {showIOS && (
          <Button
            size="sm"
            variant="secondary"
            onClick={dismiss}
            className="touch-target rounded-full"
          >
            {t('common.install_ios_done')}
          </Button>
        )}
        <Button
          size="icon"
          variant="ghost"
          onClick={dismiss}
          aria-label={t('common.close')}
          className="size-10 shrink-0 rounded-full"
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </motion.div>
    </AnimatePresence>
  )
}