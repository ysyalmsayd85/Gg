"use client"

import { AnimatePresence, motion } from "framer-motion"
import { HardDriveDownload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useLanguage } from '@/lib/hooks/use-language'

interface RemoveDownloadsModalProps {
  open: boolean
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Confirmation for the Downloads tab's "remove all offline content" control.
 * Same shell as RemoveBookModal so both library confirmations share the
 * role=dialog / aria-modal / aria-labelledby contract.
 *
 * z-[60], not z-50: bottom-nav.tsx is a `fixed ... z-50` element that is only
 * hidden from lg up. At a z-50 tie the nav wins on DOM order, so on a mobile
 * viewport it swallowed clicks on the confirm/cancel buttons and the bulk wipe
 * became impossible to confirm.
 */
export function RemoveDownloadsModal({ open, onConfirm, onCancel }: RemoveDownloadsModalProps) {
  const { t } = useLanguage()
  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-downloads-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="absolute inset-0 bg-foreground/40 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 340, damping: 30 }}
            className="glass-surface relative z-10 w-full max-w-md rounded-3xl p-6 shadow-xl"
          >
            <div className="mb-4 flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <HardDriveDownload className="size-5" />
              </div>
              <h2 id="remove-downloads-title" className="text-lg font-bold text-foreground glass-text-strong">
                {t('library.remove_all_downloads_confirm_title')}
              </h2>
            </div>

            <p className="text-sm leading-relaxed text-muted-foreground glass-text">
              {t('library.remove_all_downloads_confirm_desc')}
            </p>

            <div className="mt-6 flex items-center justify-end gap-2">
              <Button type="button" variant="ghost" onClick={onCancel} className="rounded-full">
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={onConfirm}
                data-testid="confirm-remove-all-downloads"
                // Opaque on purpose: the tonal variant is translucent and blends into the blurred backdrop (2.86:1); solid red needs white text in light, near-black in dark.
                className="rounded-full bg-destructive! text-white! dark:text-black!"
              >
                {t('library.remove_all_downloads')}
              </Button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  )
}
