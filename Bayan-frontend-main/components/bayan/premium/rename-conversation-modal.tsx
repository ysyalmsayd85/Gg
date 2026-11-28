'use client'

import { useState } from 'react'
import { useLanguage } from '@/lib/hooks/use-language'
import { useFocusTrap } from '@/lib/hooks/use-focus-trap'

export function RenameConversationModal({
  initialTitle,
  onRename,
  onClose,
}: {
  initialTitle: string
  onRename: (title: string) => void
  onClose: () => void
}) {
  const { t } = useLanguage()
  const [value, setValue] = useState(initialTitle)
  const { ref, handleKeyDown } = useFocusTrap<HTMLDivElement>(true, onClose)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('bayan.rename_conversation') ?? 'Rename'}
        className="w-full max-w-sm rounded-2xl bg-card p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
        // R6-01: focus escaped the dialog. Tab from the last control reached the
        // browser chrome and then the page behind the modal, so a keyboard user
        // could operate the sidebar while the rename box was still up. Escape
        // now closes and focus returns to the trigger that opened the modal.
        ref={ref}
        onKeyDown={handleKeyDown}
        tabIndex={-1}
      >
        <h3 className="mb-4 font-heading text-lg font-bold text-foreground">{t('bayan.rename_conversation') ?? 'Rename'}</h3>
        <input
          type="text"
          aria-label={t('bayan.rename_conversation') ?? 'Rename'}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && value.trim()) {
              onRename(value.trim())
            }
          }}
          className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground outline-none focus:border-primary"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground hover:bg-muted">{t('common.cancel') ?? 'Cancel'}</button>
          <button type="button" disabled={!value.trim()} onClick={() => { if (value.trim()) onRename(value.trim()) }} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{t('common.save') ?? 'Save'}</button>
        </div>
      </div>
    </div>
  )
}
