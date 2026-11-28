'use client'

import { useLanguage } from '@/lib/hooks/use-language'
import { useFocusTrap } from '@/lib/hooks/use-focus-trap'

export function ConfirmDialog({
  message,
  onConfirm,
  onClose,
}: {
  message: string
  onConfirm: () => void
  onClose: () => void
}) {
  const { t } = useLanguage()
  const { ref, handleKeyDown } = useFocusTrap<HTMLDivElement>(true, onClose)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={message}
        className="w-full max-w-sm rounded-2xl bg-card p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
        // R6-01: no focus trap — Tab walked out of the confirm and into the
        // sidebar behind it. Escape closes; focus returns to the trigger.
        ref={ref}
        onKeyDown={handleKeyDown}
        tabIndex={-1}
      >
        <p className="text-sm text-foreground">{message}</p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted">{t('common.cancel') ?? 'Cancel'}</button>
          <button type="button" onClick={() => { onConfirm(); onClose() }} className="rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-white dark:text-neutral-900">{t('common.confirm') ?? 'Confirm'}</button>
        </div>
      </div>
    </div>
  )
}
