"use client"

import { AnimatePresence, motion } from "framer-motion"
import { Trash2 } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"
import { HIGHLIGHT_COLORS } from "@/lib/types/reader"

const COLOR_LABEL_KEYS = [
  'reader.highlight_color_amber',
  'reader.highlight_color_green',
  'reader.highlight_color_sky',
  'reader.highlight_color_violet',
  'reader.highlight_color_pink',
] as const

interface HighlightActionsPopoverProps {
  open: boolean
  /** Position (in px, relative to the reading container) where the popover anchors. */
  position: { top: number; left: number }
  color?: string
  onRecolor?: (color: string) => void
  onDelete?: () => void
  onClose?: () => void
}

export function HighlightActionsPopover({
  open,
  position,
  color,
  onRecolor,
  onDelete,
}: HighlightActionsPopoverProps) {
  const { t, direction } = useLanguage()
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          dir={direction}
          initial={{ opacity: 0, y: 8, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.94 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          style={{ top: position.top, left: position.left }}
          className="absolute z-40 -translate-x-1/2"
        >
          <div className="flex items-center gap-1 rounded-xl bg-slate-900 px-2 py-1.5 text-white shadow-xl">
            {HIGHLIGHT_COLORS.map((swatch, i) => (
              <button
                key={swatch}
                type="button"
                aria-label={t(COLOR_LABEL_KEYS[i])}
                aria-pressed={color === swatch}
                onClick={() => onRecolor?.(swatch)}
                className="size-6 rounded-full border border-white/30 transition-transform hover:scale-110"
                style={{
                  background: swatch,
                  outline: color === swatch ? '2px solid #fff' : undefined,
                  outlineOffset: 1,
                }}
              />
            ))}
            <span className="mx-1 h-5 w-px bg-white/15" aria-hidden="true" />
            <button
              type="button"
              aria-label={t('reader.delete_highlight')}
              onClick={onDelete}
              className="flex size-8 items-center justify-center rounded-lg transition-colors hover:bg-white/10 hover:text-red-300"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
          <span
            className="absolute left-1/2 top-full size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-slate-900"
            aria-hidden="true"
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
