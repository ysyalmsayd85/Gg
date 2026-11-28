"use client"

import { useEffect, useRef } from "react"
import { motion } from "framer-motion"
import { ArrowRight, Bookmark, Languages, ListOrdered, Settings, StickyNote } from "lucide-react"
import { useLanguage } from '@/lib/hooks/use-language'

interface ReaderToolbarProps {
  visible: boolean
  currentPage: number
  totalPages: number
  isBookmarked: boolean
  /** False when the book has no parsed chapters — disables the TOC button. */
  hasChapters?: boolean
  onBack?: () => void
  onToggleBookmark?: () => void
  onOpenSettings?: () => void
  onOpenBookmarks?: () => void
  onOpenNotes?: () => void
  onOpenContents?: () => void
  onTranslateParagraph?: () => void
}

export function ReaderToolbar({
  visible,
  currentPage,
  totalPages,
  isBookmarked,
  hasChapters = false,
  onBack,
  onToggleBookmark,
  onOpenSettings,
  onOpenBookmarks,
  onOpenNotes,
  onOpenContents,
  onTranslateParagraph,
}: ReaderToolbarProps) {
  const { t, direction } = useLanguage()
  const headerRef = useRef<HTMLDivElement>(null)
  // T2.3: guard against totalPages === 0 which previously rendered "NaN%".
  const percent = totalPages > 0 ? Math.round((currentPage / totalPages) * 100) : 0

  useEffect(() => {
    const el = headerRef.current
    if (!el) return
    const buttons = el.querySelectorAll<HTMLButtonElement>('button')
    for (const btn of buttons) {
      if (!visible) {
        btn.tabIndex = -1
      } else {
        btn.removeAttribute('tabindex')
      }
    }
  }, [visible])

  return (
    <motion.header
      dir={direction}
      initial={false}
      animate={{
        opacity: visible ? 1 : 0,
        y: visible ? 0 : -24,
        // `opacity: 0` + `aria-hidden` alone leaves the faded toolbar fully
        // present for hit-testing and still inside the accessibility tree, so
        // its text is exposed while invisible — and axe keeps walking it and
        // reports a bogus ~1:1 color-contrast failure for the page indicator.
        // Flip `visibility` as well so the hidden chrome is genuinely gone,
        // delayed until the fade-out finishes so the animation still reads.
        visibility: visible ? "visible" : "hidden",
      }}
      transition={{
        duration: 0.28,
        ease: "easeOut",
        visibility: { duration: 0, delay: visible ? 0 : 0.28 },
      }}
      aria-hidden={!visible}
      className="fixed inset-x-0 top-0 z-40"
    >
      <div ref={headerRef}>
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 bg-card/90 px-3 py-2.5 shadow-sm backdrop-blur-md sm:rounded-b-2xl">
        {/* Back */}
        <button
          type="button"
          onClick={onBack}
          aria-label={t('common.back')}
          className="flex size-10 items-center justify-center rounded-full text-card-foreground transition-colors hover:bg-muted"
        >
          <ArrowRight className="size-5" />
        </button>

        {/* Page indicator */}
        <div className="flex flex-col items-center leading-tight">
          <span className="text-sm font-semibold text-card-foreground">
            {t('reader.page_of', { current: currentPage, total: totalPages })}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {t('reader.percent_complete', { percent })}
          </span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenContents}
            disabled={!hasChapters}
            aria-label={t('reader.toc')}
            className="flex size-10 items-center justify-center rounded-full text-card-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
          >
            <ListOrdered className="size-5" />
          </button>
          <button
            type="button"
            onClick={onOpenNotes}
            aria-label={t('reader.notes_label')}
            className="flex size-10 items-center justify-center rounded-full text-card-foreground transition-colors hover:bg-muted"
          >
            <StickyNote className="size-5" />
          </button>
          <button
            type="button"
            onClick={onToggleBookmark}
            aria-label={isBookmarked ? t('reader.remove_bookmark') : t('reader.add_bookmark')}
            aria-pressed={isBookmarked}
            className="flex size-10 items-center justify-center rounded-full transition-colors hover:bg-muted"
          >
            <Bookmark
              className={
                isBookmarked
                  ? "size-5 fill-primary text-primary"
                  : "size-5 text-card-foreground"
              }
            />
          </button>
          <button
            type="button"
            onClick={onOpenBookmarks}
            aria-label={t('reader.bookmark_list_label')}
            className="flex size-10 items-center justify-center rounded-full text-card-foreground transition-colors hover:bg-muted"
          >
            <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
              <path
                d="M4 5.5h16M4 12h16M4 18.5h10"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={onTranslateParagraph}
            aria-label={t('reader.translate_paragraph')}
            className="flex size-10 items-center justify-center rounded-full text-card-foreground transition-colors hover:bg-muted"
          >
            <Languages className="size-5" />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t('reader.settings_title')}
            className="flex size-10 items-center justify-center rounded-full text-card-foreground transition-colors hover:bg-muted"
          >
            <Settings className="size-5" />
          </button>
        </div>
      </div>
      </div>
    </motion.header>
  )
}
