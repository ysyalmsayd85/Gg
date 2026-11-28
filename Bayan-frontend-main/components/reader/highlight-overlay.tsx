"use client"

import { AnimatePresence, motion } from "framer-motion"
import { Highlighter, Languages, Share2, Speaker, StickyNote } from "lucide-react"
import { useLanguage } from "@/lib/hooks/use-language"

interface HighlightOverlayProps {
  open: boolean
  /** Position (in px, relative to the reading container) where the tooltip anchors. */
  position: { top: number; left: number }
  onHighlight?: () => void
  onNote?: () => void
  onTranslate?: () => void
  onListen?: () => void
  onShare?: () => void
}

export function HighlightOverlay({
  open,
  position,
  onHighlight,
  onNote,
  onTranslate,
  onListen,
  onShare,
}: HighlightOverlayProps) {
  const { t, direction } = useLanguage()

  // Roving focus across the five actions. Arrow keys move between them, which
  // is what a keyboard user expects from a toolbar; the direction is mirrored
  // in RTL so the keys always follow the visual order.
  const handleToolbarKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') {
      return
    }
    const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button'))
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (buttons.length === 0 || current === -1) return
    e.preventDefault()
    const goesRight = e.key === 'ArrowRight' || e.key === 'ArrowDown'
    const forward = direction === 'rtl' ? !goesRight : goesRight
    const next = (forward ? current + 1 : current - 1 + buttons.length) % buttons.length
    buttons[next]?.focus()
  }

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
          <div
            role="toolbar"
            aria-label={t('common.actions')}
            aria-orientation="horizontal"
            onKeyDown={handleToolbarKeyDown}
            className="flex items-stretch overflow-hidden rounded-xl bg-slate-900 text-white shadow-xl"
          >
            <ActionButton label={t('reader.highlight_action')} onClick={onHighlight}>
              <Highlighter className="size-4" />
            </ActionButton>
            <span className="my-2 w-px bg-white/15" aria-hidden="true" />
            <ActionButton label={t('reader.note_action')} onClick={onNote}>
              <StickyNote className="size-4" />
            </ActionButton>
            <span className="my-2 w-px bg-white/15" aria-hidden="true" />
            <ActionButton label={t('reader.translate')} onClick={onTranslate}>
              <Languages className="size-4" />
            </ActionButton>
            <span className="my-2 w-px bg-white/15" aria-hidden="true" />
            <ActionButton label={t('reader.listen')} onClick={onListen}>
              <Speaker className="size-4" />
            </ActionButton>
            <span className="my-2 w-px bg-white/15" aria-hidden="true" />
            <ActionButton label={t('common.share')} onClick={onShare}>
              <Share2 className="size-4" />
            </ActionButton>
          </div>
          {/* pointer */}
          <span
            className="absolute left-1/2 top-full size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-slate-900"
            aria-hidden="true"
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function ActionButton({
  label,
  children,
  onClick,
}: {
  label: string
  children: React.ReactNode
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium transition-colors hover:bg-white/10"
    >
      {children}
      <span>{label}</span>
    </button>
  )
}
