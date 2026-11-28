'use client'

import { useEffect, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bookmark, BookmarkCheck, BookOpen, Copy, X } from 'lucide-react'
import { toast } from 'sonner'
import { useLanguage } from '@/lib/hooks/use-language'
import { PronunciationButton } from './pronunciation-button'
import type { TranslationState } from '@/lib/stores/reader-store'
import { isFeatureEnabled } from '@/lib/feature-flags'

interface TranslationPopupProps {
  open: boolean
  position: { top: number; left: number }
  translation: TranslationState & {
    phonetic?: string
    partOfSpeech?: string
    audioUrls?: { american?: string; british?: string; slow?: string }
  }
  isSaved?: boolean
  onClose: () => void
  onSave?: () => void
  onDetails?: () => void
}

export function TranslationPopup({
  open,
  position,
  translation,
  isSaved = false,
  onClose,
  onSave,
  onDetails,
}: TranslationPopupProps) {
  const { t, direction } = useLanguage()
  const { selectedText, translatedText, isTranslating, error, phonetic, partOfSpeech, audioUrls } = translation

  // The popup is centred on the tapped word and then clamped so it stays fully
  // inside the reading column. Without the clamp a word near either edge (very
  // common at 360-480px) pushed the panel off-screen, taking its Word details /
  // Save / Copy / pronunciation buttons with it — they became unreachable.
  const popupRef = useRef<HTMLDivElement>(null)
  const [clampedLeft, setClampedLeft] = useState<number | null>(null)

  useLayoutEffect(() => {
    if (!open) {
      setClampedLeft(null)
      return
    }
    const node = popupRef.current
    if (!node) return
    const parent = node.offsetParent as HTMLElement | null
    const limit = parent ? parent.clientWidth : window.innerWidth
    // offsetWidth is the untransformed layout width, so the enter animation's
    // scale: 0.94 does not skew the measurement.
    const half = node.offsetWidth / 2
    setClampedLeft(Math.min(Math.max(position.left, half), Math.max(half, limit - half)))
  }, [open, position.left])

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  const handleCopy = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation()
      if (!translatedText) return
      try {
        await navigator.clipboard.writeText(translatedText)
        toast.success(t('common.copied') ?? 'Copied')
      } catch {
        /* clipboard unavailable */
      }
    },
    [translatedText, t],
  )

  const handleSave = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      onSave?.()
    },
    [onSave],
  )

  const handleDetails = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      onDetails?.()
    },
    [onDetails],
  )

  return (
    <AnimatePresence>
      {open && selectedText && (
        <motion.div
          ref={popupRef}
          dir={direction}
          role="tooltip"
          aria-label={t('reader.translation_panel_title') ?? 'Translation'}
          initial={{ opacity: 0, x: '-50%', y: 8, scale: 0.94 }}
          animate={{ opacity: 1, x: '-50%', y: 0, scale: 1 }}
          exit={{ opacity: 0, x: '-50%', y: 8, scale: 0.94 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          style={{ top: position.top, left: clampedLeft ?? position.left }}
          // Horizontal centring must live in motion's own `x`, not in a
          // `-translate-x-1/2` class: framer-motion writes an inline
          // `transform` for y/scale, and an inline transform beats the utility
          // class, so the class was silently discarded and the panel's left edge
          // sat on the word's centre instead of being centred on it.
          className="absolute z-40"
          onClick={(e) => e.stopPropagation()}
          onMouseUp={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          <div className="w-72 overflow-hidden rounded-xl bg-slate-900 text-white shadow-xl sm:w-80">
            {/* Word + metadata header */}
            <div className="flex items-start justify-between border-b border-white/10 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold leading-tight">{selectedText}</p>
                {(phonetic || partOfSpeech) && (
                  <p className="mt-0.5 text-xs text-white/50">
                    {phonetic && <span>{phonetic}</span>}
                    {phonetic && partOfSpeech && <span className="mx-1">·</span>}
                    {partOfSpeech && <span>{partOfSpeech}</span>}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="ms-2 shrink-0 rounded-md p-1 transition-colors hover:bg-white/10"
                aria-label={t('common.close') ?? 'Close'}
              >
                <X className="size-3.5" />
              </button>
            </div>

            {/* Translation content */}
            <div className="px-4 py-3">
              {isTranslating ? (
                <div className="space-y-2">
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-white/10" />
                  <div className="h-3.5 w-1/2 animate-pulse rounded bg-white/10" />
                </div>
              ) : error ? (
                <div className="flex items-center gap-2 text-sm text-red-400">
                  <span>{t('reader.translation_error') ?? 'Translation unavailable'}</span>
                </div>
              ) : (
                <p className="text-sm leading-relaxed text-white/90">{translatedText}</p>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex items-center border-t border-white/10 px-4 py-2">
              <PronunciationButton
                text={selectedText}
                language={translation.sourceLanguage}
                audioUrls={audioUrls}
                disabled={isTranslating}
              />

              {isFeatureEnabled('VOCABULARY') && onSave && (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isTranslating}
                  className="inline-flex items-center justify-center rounded-md p-1.5 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label={isSaved ? 'Saved to vocabulary' : 'Save to vocabulary'}
                >
                  {isSaved ? (
                    <BookmarkCheck className="size-3.5 text-green-400" />
                  ) : (
                    <Bookmark className="size-3.5" />
                  )}
                </button>
              )}

              {onDetails && (
                <button
                  type="button"
                  onClick={handleDetails}
                  disabled={isTranslating}
                  className="inline-flex items-center justify-center rounded-md p-1.5 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label={t('reader.word_details') ?? 'Word details'}
                >
                  <BookOpen className="size-3.5" />
                </button>
              )}

              <div className="flex-1" />

              {!isTranslating && translatedText && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center justify-center rounded-md p-1.5 transition-colors hover:bg-white/10"
                  aria-label={t('reader.copy_translation') ?? 'Copy translation'}
                >
                  <Copy className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* pointer triangle */}
          <span
            className="absolute left-1/2 top-full size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-slate-900"
            aria-hidden="true"
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
