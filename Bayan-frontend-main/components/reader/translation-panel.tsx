"use client"

import { useEffect } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Copy, X, Loader2, AlertCircle } from "lucide-react"
import { toast } from "sonner"
import { useLanguage } from "@/lib/hooks/use-language"
import { PronunciationButton } from "./pronunciation-button"

interface TranslationPanelProps {
  open: boolean
  position: { top: number; left: number }
  selectedText: string
  translatedText: string
  isTranslating: boolean
  error: string | null
  audioUrls?: { american?: string; british?: string; slow?: string }
  sourceLanguage?: string
  phonetic?: string
  onClose: () => void
}

export function TranslationPanel({
  open,
  position,
  selectedText,
  translatedText,
  isTranslating,
  error,
  audioUrls,
  sourceLanguage,
  phonetic,
  onClose,
}: TranslationPanelProps) {
  const { t, direction } = useLanguage()

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, onClose])

  const handleCopy = async () => {
    if (!translatedText) return
    try {
      await navigator.clipboard.writeText(translatedText)
      toast.success(t("common.copied") ?? "Copied")
    } catch {
      /* clipboard unavailable */
    }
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
          onClick={(e) => e.stopPropagation()}
          onMouseUp={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          <div className="w-80 rounded-xl bg-slate-900 text-white shadow-xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-white/70">
                {t("reader.translation_panel_title")}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md p-1 transition-colors hover:bg-white/10"
                aria-label={t("common.close") ?? "Close"}
              >
                <X className="size-3.5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4">
              {/* Original text */}
              <p className="mb-1 text-xs text-white/50 leading-relaxed line-clamp-3">
                {selectedText}
              </p>
              {phonetic && (
                <p className="mb-3 text-[11px] text-white/40" dir="ltr">
                  {phonetic}
                </p>
              )}

              {/* Divider */}
              <div className="mb-3 border-t border-white/10" />

              {/* Translation result */}
              {isTranslating ? (
                <div className="flex items-center gap-2 py-3 text-sm text-white/60">
                  <Loader2 className="size-4 animate-spin" />
                  <span>{t("reader.translating")}</span>
                </div>
              ) : error ? (
                <div className="flex items-center gap-2 py-3 text-sm text-red-400">
                  <AlertCircle className="size-4" />
                  <span>{t("reader.translation_error")}</span>
                </div>
              ) : (
                <p className="text-sm leading-relaxed text-white/90">
                  {translatedText}
                </p>
              )}
            </div>

            {/* Footer actions */}
            {!isTranslating && translatedText && (
              <div className="flex items-center gap-1 border-t border-white/10 px-4 py-2.5">
                <PronunciationButton
                  text={selectedText}
                  language={sourceLanguage}
                  audioUrls={audioUrls}
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium transition-colors hover:bg-white/20"
                >
                  <Copy className="size-3.5" />
                  <span>{t("reader.copy_translation")}</span>
                </button>
              </div>
            )}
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
