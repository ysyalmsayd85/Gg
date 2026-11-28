"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { useLanguage } from "@/lib/hooks/use-language"

interface NoteComposerProps {
  open: boolean
  /** Position (in px, relative to the reading container) where the popover anchors. */
  position: { top: number; left: number }
  onSave?: (note: string) => void
  onCancel?: () => void
}

/**
 * T2.3: small textarea popover shown after tapping "Note" on a text
 * selection so the user can author the note before it is saved.
 */
export function NoteComposer({ open, position, onSave, onCancel }: NoteComposerProps) {
  const { t, direction } = useLanguage()
  const [value, setValue] = useState("")
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (open) {
      setValue("")
      const raf = requestAnimationFrame(() => textareaRef.current?.focus())
      return () => cancelAnimationFrame(raf)
    }
  }, [open])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation()
      onCancel?.()
    }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      onSave?.(value.trim())
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          dir={direction}
          role="dialog"
          aria-label={t("reader.note_action")}
          initial={{ opacity: 0, y: 8, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.94 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          style={{ top: position.top, left: position.left }}
          className="absolute z-40 -translate-x-1/2"
          // Keep taps inside the composer from bubbling to the reading
          // surface (which toggles chrome / closes popovers).
          onClick={(e) => e.stopPropagation()}
          onMouseUp={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          onKeyDown={handleKeyDown}
        >
          <div className="w-72 rounded-xl bg-slate-900 p-2 text-white shadow-xl">
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              rows={3}
              aria-label={t("reader.note_action")}
              placeholder={t("reader.note_placeholder")}
              className="w-full resize-none rounded-lg bg-white/10 px-2.5 py-2 text-sm leading-relaxed placeholder:text-white/50 focus:outline-none focus:ring-1 focus:ring-white/40"
            />
            <div className="mt-2 flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={onCancel}
                className="rounded-lg px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/10"
              >
                {t("common.cancel")}
              </button>
              <button
                type="button"
                onClick={() => onSave?.(value.trim())}
                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-slate-900 transition-colors hover:bg-primary/90"
              >
                {t("common.save")}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
