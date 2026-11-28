"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import dynamic from "next/dynamic"
import { toast } from "sonner"
import {
  type BookMeta,
  type Bookmark,
  type Chapter,
  type HighlightAnchor,
  type Note,
  type ReaderTheme,
  type ThemePreset,
  themeColors,
} from "@/lib/types/reader"
import { CloudOff } from "lucide-react"
import { hasHighlightAnchor, getParagraphHighlights, splitTextByHighlights } from "@/lib/utils/highlights"
import {
  computeVisibleParagraph,
  firstParagraphIndexForPage,
  shouldVirtualizeParagraphs,
} from "@/lib/utils/reader-pagination"
import type { VirtuosoHandle } from "react-virtuoso"
import { useLanguage } from "@/lib/hooks/use-language"
import { ReaderToolbar } from "./reader-toolbar"
import { BookmarkList } from "./bookmark-list"
import { NotesPanel } from "./notes-panel"
import { HighlightOverlay } from "./highlight-overlay"
import { HighlightActionsPopover } from "./highlight-actions"
import { NoteComposer } from "./note-composer"
import { TranslationPanel } from "./translation-panel"
import { ParagraphTranslationSheet } from "./paragraph-translation-sheet"
import { TranslationPopup } from "./translation-popup"
import { useTranslation } from "@/lib/hooks/use-translation"
import { useTranslationTarget } from "@/lib/hooks/use-translation-target"
import { SUPPORTED_LANGUAGES } from "@/lib/stores/language-store"
import { useOnline } from "@/lib/hooks/use-online"
import { useReaderSelection } from "@/lib/hooks/use-reader-selection"
import { useReaderTranslation } from "@/lib/hooks/use-reader-translation"
import { splitIntoWords, isWordLikeSegment } from "@/lib/utils/word-boundaries"
import { resolveWordTap, isTapGesture, type PointerPoint } from "@/lib/utils/reader-selection"

const WordDetailsSheet = dynamic(
  () => import("./word-details-sheet").then((m) => ({ default: m.WordDetailsSheet })),
  { ssr: false },
)
const WordDetailsPanel = dynamic(
  () => import("./word-details-panel").then((m) => ({ default: m.WordDetailsPanel })),
  { ssr: false },
)
import { AudioControls } from "./audio-controls"
import { useAudioPronunciation } from "@/lib/hooks/use-audio-pronunciation"
import { TocDrawer } from "./toc-drawer"
import { VirtualizedParagraphList } from "./virtualized-paragraph-list"
import { ReadingProgress } from "./reading-progress"
import { ReportDialog } from "./report-dialog"
import { isFeatureEnabled } from "@/lib/feature-flags"

// Settings drawer is below the fold and only shown on demand — load lazily.
const ReaderSettings = dynamic(
  () => import("./reader-settings").then((m) => ({ default: m.ReaderSettings })),
  { ssr: false },
)

const SETTINGS_KEY = "bayan_reader_settings"
const SCROLL_THROTTLE_MS = 200

interface ReaderScreenProps {
  book: BookMeta
  paragraphs: string[]
  /** Backend page number per paragraph (T2.3); empty when the API has no page data. */
  pages?: number[]
  chapters?: Chapter[]
  bookmarks: Bookmark[]
  notes: Note[]
  presets: ThemePreset[]
  bookId?: string
  onAddBookmark?: () => void
  onRemoveBookmark?: (id: string) => void
  onAddNote?: (data: { quote: string; note?: string; color?: string }) => void
  onAddHighlight?: (quote: string, anchor?: HighlightAnchor) => void
  onUpdateNoteColor?: (id: string, color: string) => void
  onRemoveNote?: (id: string) => void
  onGoToPage?: (page: number) => void
  onSetCurrentPage?: (page: number) => void
}

type ActiveDrawer = "none" | "settings" | "bookmarks" | "notes" | "contents"

const DEFAULT_SETTINGS = { theme: "day" as ReaderTheme, fontSize: 20, brightness: 100 }

function loadSettings(): typeof DEFAULT_SETTINGS {
  if (typeof window === "undefined") return DEFAULT_SETTINGS
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<typeof DEFAULT_SETTINGS>
    const theme: ReaderTheme =
      parsed.theme === "night" || parsed.theme === "warm" || parsed.theme === "cool" ? parsed.theme : "day"
    const fontSize = typeof parsed.fontSize === "number" ? Math.min(32, Math.max(14, parsed.fontSize)) : 20
    const brightness = typeof parsed.brightness === "number" ? Math.min(100, Math.max(20, parsed.brightness)) : 100
    return { theme, fontSize, brightness }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function ReaderScreen({
  book,
  paragraphs,
  pages = [],
  chapters = [],
  bookmarks,
  notes,
  presets,
  bookId,
  onAddBookmark,
  onRemoveBookmark,
  onAddNote,
  onAddHighlight,
  onUpdateNoteColor,
  onRemoveNote,
  onGoToPage,
  onSetCurrentPage,
}: ReaderScreenProps) {
  const { t, direction } = useLanguage()
  const online = useOnline()
  const router = useRouter()
  const { selectedText, translatedText, isTranslating, error: translationError, translateText, clearTranslation, sourceLanguage, phonetic, audioUrls } = useTranslation()
  const { effectiveTarget: translationTarget } = useTranslationTarget()
  const translationTargetLabel = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === translationTarget)?.label ?? translationTarget,
    [translationTarget],
  )
  const { isPlaying, currentText: playingText, speed, speedOptions, playPronunciation, stop: stopAudio, setSpeed } = useAudioPronunciation()
  const [audioControlsOpen, setAudioControlsOpen] = useState(false)
  const [chromeVisible, setChromeVisible] = useState(true)
  const [drawer, setDrawer] = useState<ActiveDrawer>("none")
  const [theme, setTheme] = useState<ReaderTheme>("day")
  const [fontSize, setFontSize] = useState(20)
  const [brightness, setBrightness] = useState(100)
  const [settingsHydrated, setSettingsHydrated] = useState(false)
  const [showReport, setShowReport] = useState(false)
  // T2.3: the paragraph currently at the top of the viewport, used for
  // chapter tracking and backend-page pagination.
  const [visibleParagraph, setVisibleParagraph] = useState(0)
  // FP-3.5: bottom-sheet paragraph translation ("Translate this paragraph").
  const [paragraphSheetOpen, setParagraphSheetOpen] = useState(false)
  const paragraphRequestRef = useRef("")

  // Responsive: lg breakpoint (1024px) determines sheet vs panel
  const [isDesktop, setIsDesktop] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    setIsDesktop(mq.matches)
    const handler = (e: MediaQueryListEvent) => setIsDesktop(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])
  const contentRef = useRef<HTMLDivElement>(null)
  const lastScrollUpdate = useRef(0)
  const virtuosoRef = useRef<VirtuosoHandle | null>(null)

  // Selection / highlight / note-authoring subsystem (tooltip, composer, popover).
  const {
    overlay,
    noteComposer,
    highlightActions,
    activeHighlightColor,
    handleSelection,
    clearSelection,
    handleHighlight,
    handleOpenNoteComposer,
    handleSaveNote,
    handleCancelNote,
    handleShare,
    handleTranslate,
    handleListen,
    openHighlightActions,
    handleRecolorHighlight,
    handleDeleteHighlight,
    consumeSurfaceTap: consumeSelectionSurfaceTap,
    closeSelectionPopovers,
  } = useReaderSelection({
    contentRef,
    notes,
    onAddHighlight,
    onAddNote,
    onUpdateNoteColor,
    onRemoveNote,
    t,
    translateText,
    playPronunciation,
    direction,
    setChromeVisible,
    setAudioControlsOpen,
  })

  // Tap-to-translate / vocabulary subsystem (popup, word details).
  const {
    translation: enhancedTranslation,
    translationPopup,
    wordDetails,
    isWordSaved,
    savingWord,
    openTranslationAt,
    closeTranslationPopup,
    closeTranslationPopupOnScroll,
    closeWordDetails,
    consumeSurfaceTap: consumeTranslationSurfaceTap,
    handleTranslationPopupSave,
    handleTranslationPopupDetails,
    handleWordDetailsSave,
    handleWordDetailsRetry,
  } = useReaderTranslation({
    contentRef,
    book,
    bookId,
    paragraphs,
    setChromeVisible,
    t,
  })

  // Set by the capture-phase `mouseup`/`touchend` so the browser's trailing
  // `click` can be told apart from a fresh tap, and mirrored from render so the
  // click handler knows whether a gesture layer is currently on screen.
  const suppressGestureClickRef = useRef(false)
  const gestureLayerOpenRef = useRef(false)
  gestureLayerOpenRef.current =
    overlay.open || noteComposer.open || highlightActions.open || translationPopup.open

  // Tapping the reading surface toggles the immersive chrome (auto-hide
  // effect), unless a transient layer claims the tap first (composer →
  // highlight actions → selection overlay → translation popup).
  //
  // Every press-release on the surface is followed by a `click` on the same
  // element, and that click belongs to the gesture — not to a new tap on empty
  // surface. Without the guard below, a mouse drag that selected text (or a
  // tap on a word) opened its layer on `mouseup` and the trailing `click`
  // consumed it a frame later, so the five selection actions flashed and
  // vanished and mouse users could never use them. A click is only allowed to
  // dismiss a layer when no gesture layer is open, which keeps "tap away to
  // dismiss" working while protecting the layer a gesture just opened.
  const handleSurfaceTap = useCallback(() => {
    if (suppressGestureClickRef.current) {
      suppressGestureClickRef.current = false
      if (gestureLayerOpenRef.current) return
    }
    if (consumeSelectionSurfaceTap()) return
    if (consumeTranslationSurfaceTap()) return
    setChromeVisible((v) => !v)
  }, [consumeSelectionSurfaceTap, consumeTranslationSurfaceTap])

  // Word-level tap handler for tap-to-translate: close the selection layers,
  // then open the translation popup anchored above the tapped word.
  const handleWordTap = useCallback(
    (e: React.MouseEvent, wordText: string, paragraphIndex: number) => {
      e.stopPropagation()
      closeSelectionPopovers()
      openTranslationAt(wordText, paragraphIndex, e.currentTarget.getBoundingClientRect())
    },
    [closeSelectionPopovers, openTranslationAt],
  )

  const isBookmarked = bookmarks.some((b) => b.page === book.currentPage)
  // T2.3: pagination display follows backend page boundaries when present.
  const hasBackendPages = pages.length > 0 && pages.length === paragraphs.length
  // T2.4: window large books through react-virtuoso. `mounted` keeps the
  // server render and the first client render identical (hydration-safe) and
  // guarantees contentRef exists before Virtuoso attaches its scroll parent.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const isVirtualized = shouldVirtualizeParagraphs(paragraphs.length) && mounted

  const anchoredNotes = useMemo(
    () => (isFeatureEnabled('HIGHLIGHTS') ? notes.filter(hasHighlightAnchor) : []),
    [notes],
  )

  // Hydrate persisted reader settings after mount (avoids SSR hydration mismatch).
  useEffect(() => {
    const s = loadSettings()
    setTheme(s.theme)
    setFontSize(s.fontSize)
    setBrightness(s.brightness)
    setSettingsHydrated(true)
  }, [])

  // Persist reader settings whenever they change — but only once hydration has
  // happened. The defaults (`day`/20/100) are the pre-hydration state, and this
  // effect also runs on mount, so ungated it wrote those defaults straight over
  // the stored settings before the hydration above was applied. Under StrictMode
  // the double-invoked mount made the loss permanent: a theme the user had
  // chosen came back as "day" on every reload.
  useEffect(() => {
    if (!settingsHydrated) return
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme, fontSize, brightness }))
    } catch { /* ignore */ }
  }, [settingsHydrated, theme, fontSize, brightness])

  const closeDrawer = useCallback(() => setDrawer("none"), [])

  // FP-3.5: translate the paragraph currently at the top of the viewport.
  const handleTranslateParagraph = useCallback(() => {
    const text = paragraphs[visibleParagraph]
    if (!text || !text.trim()) return
    paragraphRequestRef.current = text
    clearTranslation()
    setParagraphSheetOpen(true)
    // translateText returns a promise; fire the request after the sheet mounts.
    void translateText(text)
  }, [visibleParagraph, paragraphs, translateText, clearTranslation])

  const handleBack = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back()
    } else if (bookId) {
      router.push(`/book/${bookId}`)
    }
  }, [router, bookId])

  const handleToggleBookmark = useCallback(() => {
    if (isBookmarked) {
      const bm = bookmarks.find((b) => b.page === book.currentPage)
      if (bm) {
        Promise.resolve(onRemoveBookmark?.(bm.id)).catch(() => {
          toast.error(t('reader.save_failed'))
        })
      }
    } else {
      Promise.resolve(onAddBookmark?.()).catch(() => {
        toast.error(t('reader.save_failed'))
      })
    }
  }, [isBookmarked, bookmarks, book.currentPage, onAddBookmark, onRemoveBookmark, t])

  const handleRemoveBookmark = useCallback(
    (id: string) => {
      Promise.resolve(onRemoveBookmark?.(id)).catch(() => {
        toast.error(t('reader.save_failed'))
      })
    },
    [onRemoveBookmark, t],
  )

  const handleRemoveNote = useCallback(
    (id: string) => {
      Promise.resolve(onRemoveNote?.(id)).catch(() => {
        toast.error(t('reader.save_failed'))
      })
    },
    [onRemoveNote, t],
  )

  // Scroll-based page tracking (throttled). With backend page boundaries the
  // page comes from the visible paragraph; otherwise a scroll-ratio heuristic
  // is used (T2.3). Windowed books are driven by Virtuoso's range callback
  // instead (T2.4).
  const handleScroll = useCallback(() => {
    if (isVirtualized) return
    // Close translation popup on scroll
    closeTranslationPopupOnScroll()
    const el = contentRef.current
    if (!el) return
    const now = Date.now()
    if (now - lastScrollUpdate.current < SCROLL_THROTTLE_MS) return
    lastScrollUpdate.current = now
    const { scrollTop, scrollHeight, clientHeight } = el
    let nextPage: number
    if (hasBackendPages) {
      const index = computeVisibleParagraph(scrollTop, scrollHeight, clientHeight, paragraphs.length)
      setVisibleParagraph((prev) => (prev === index ? prev : index))
      nextPage = pages[index] ?? 1
    } else {
      const range = scrollHeight - clientHeight
      if (range <= 0) return
      nextPage = Math.ceil((scrollTop / range) * book.totalPages)
    }
    nextPage = Math.max(1, Math.min(book.totalPages, nextPage))
    onSetCurrentPage?.(nextPage)
  }, [book.totalPages, hasBackendPages, pages, paragraphs.length, isVirtualized, closeTranslationPopupOnScroll, onSetCurrentPage])

  // T2.4: page tracking for windowed books — driven by the first visible item.
  const handleVisibleStartChange = useCallback(
    (startIndex: number) => {
      setVisibleParagraph(startIndex)
      let nextPage: number
      if (hasBackendPages) {
        nextPage = pages[startIndex] ?? 1
      } else {
        nextPage = Math.round(((startIndex + 0.5) / Math.max(1, paragraphs.length)) * book.totalPages)
      }
      nextPage = Math.max(1, Math.min(book.totalPages, nextPage))
      onSetCurrentPage?.(nextPage)
    },
    [book.totalPages, hasBackendPages, pages, paragraphs.length, onSetCurrentPage],
  )

  // Scroll the reading surface so the given paragraph sits at the top.
  // Returns false when the target cannot be scrolled to (e.g. it is not
  // mounted in a windowed book and no virtualizer handle exists yet).
  const scrollToParagraph = useCallback(
    (index: number): boolean => {
      if (isVirtualized) {
        virtuosoRef.current?.scrollToIndex({ index, align: "start" })
        return true
      }
      try {
        const target = contentRef.current?.querySelector(`[data-paragraph-index="${index}"]`)
        if (!target) return false
        target.scrollIntoView({ block: "start" })
        return true
      } catch {
        return false
      }
    },
    [isVirtualized],
  )

  // Jump to a page and scroll the reading surface there (bookmark navigation).
  const handleGoToPage = useCallback(
    (page: number) => {
      const el = contentRef.current
      if (el && book.totalPages > 1 && paragraphs.length > 0 && (isVirtualized || hasBackendPages)) {
        let index = -1
        if (hasBackendPages) {
          index = firstParagraphIndexForPage(pages, page)
        } else {
          index = Math.floor(((page - 1) / (book.totalPages - 1)) * (paragraphs.length - 1))
        }
        scrollToParagraph(Math.max(0, index))
      } else if (el && book.totalPages > 1) {
        const ratio = (page - 1) / (book.totalPages - 1)
        el.scrollTop = ratio * (el.scrollHeight - el.clientHeight)
      }
      onGoToPage?.(page)
    },
    [book.totalPages, hasBackendPages, pages, paragraphs.length, isVirtualized, scrollToParagraph, onGoToPage],
  )

  // Resume at the saved position once content has rendered. Windowed books
  // resume through `initialTopMostItemIndex` instead (frozen per book below).
  useEffect(() => {
    if (isVirtualized) return
    const el = contentRef.current
    if (!el || book.totalPages <= 1) return
    // Opening at page 1 is the top of the scroll content — scrolling the first
    // paragraph to the top would hide the header above it and misreport the
    // page (short books), so only scroll for a resume position past page 1.
    if (book.currentPage <= 1) return
    if (hasBackendPages) {
      const index = firstParagraphIndexForPage(pages, book.currentPage)
      if (index >= 0) {
        scrollToParagraph(index)
        return
      }
    }
    const ratio = (book.currentPage - 1) / (book.totalPages - 1)
    el.scrollTop = ratio * (el.scrollHeight - el.clientHeight)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId, paragraphs])

  // T2.4: computed once per book — later re-renders must never re-scroll.
  const initialTopMostItemIndex = useMemo(() => {
    if (!paragraphs.length || book.currentPage <= 1) return 0
    if (hasBackendPages) {
      const index = firstParagraphIndexForPage(pages, book.currentPage)
      if (index >= 0) return index
      return 0
    }
    if (book.totalPages <= 1) return 0
    return Math.min(
      paragraphs.length - 1,
      Math.max(0, Math.floor(((book.currentPage - 1) / (book.totalPages - 1)) * (paragraphs.length - 1))),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId])

  // T2.3: map the current chapter from the actual visible paragraph index —
  // not from the `(page - 1) * N` heuristic.
  const currentChapter = useMemo(() => {
    if (!chapters.length) return null
    let current = chapters[0]
    for (const ch of chapters) {
      if (ch.start_index <= visibleParagraph) current = ch
      else break
    }
    return current
  }, [chapters, visibleParagraph])

  const dimOpacity = 1 - brightness / 100
  const c = themeColors[theme]

  // D11: the reading surface records where the press started so a word span's
  // mouseup can tell a tap from a drag (see `isTapGesture`).
  const pointerDownRef = useRef<PointerPoint | null>(null)

  // D7: the five selection actions used to be reachable only through a pointer.
  // `handleSelection` is bound to mouseup/touchend, and a selection built with
  // the keyboard (Shift+Arrow, Shift+Home/End) fires neither, so a keyboard
  // user could never open the action tooltip at all. This re-runs the same
  // handler for keyboard-driven selection, and Escape dismisses it.
  const handleReaderKeyUp = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      // Only react to keys pressed on the reading surface itself. Events that
      // bubble out of a focused control (the selection-action toolbar, a
      // drawer) belong to that control.
      if (e.target !== e.currentTarget) return

      if (e.key === "Escape") {
        if (overlay.open || highlightActions.open) {
          clearSelection()
          closeSelectionPopovers()
        }
        return
      }

      const isSelectionKey =
        e.shiftKey ||
        e.key === "ArrowUp" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight" ||
        e.key === "Home" ||
        e.key === "End"
      if (isSelectionKey) handleSelection()
    },
    [overlay.open, highlightActions.open, clearSelection, closeSelectionPopovers, handleSelection],
  )

  // Shared paragraph renderer for both plain and windowed rendering; keeps the
  // `data-paragraph-index` anchor used by jumps, notes and highlight mapping.
  const renderParagraph = useCallback(
    (p: string, i: number) => {
      const ranges = getParagraphHighlights(anchoredNotes, i)
      const wordSegments = splitIntoWords(p)

      return (
        <p key={i} data-paragraph-index={i} style={{ color: "var(--reader-text)" }}>
          {ranges.length === 0
            ? wordSegments.map((segment, j) =>
                isWordLikeSegment(segment) ? (
                  <span
                    key={j}
                    data-word-index={j}
                    className="cursor-pointer rounded-sm transition-colors hover:bg-white/10"
                    onMouseUp={(e) => {
                      // D11: a single `mouseup` on a word can mean "tap this
                      // word" or "I selected this word". Two signals separate
                      // them — the pointer must not have travelled (a drag is
                      // a selection, even one word wide) and the live
                      // selection must stay inside this span. A drag that fails
                      // either test returns early *without* stopping
                      // propagation, so the surface's own mouseup handler runs
                      // and opens the five selection actions.
                      if (!isTapGesture(pointerDownRef.current, { x: e.clientX, y: e.clientY })) return
                      const tapped = resolveWordTap(window.getSelection(), e.currentTarget)
                      if (tapped === null) return
                      e.stopPropagation()
                      handleWordTap(e, tapped, i)
                    }}
                  >
                    {segment}
                  </span>
                ) : (
                  segment
                ),
              )
            : splitTextByHighlights(p, ranges).map((segment, j) =>
                segment.range ? (
                  <mark
                    key={j}
                    data-note-id={segment.range.noteId}
                    onClick={(e) => {
                      e.stopPropagation()
                      openHighlightActions(segment.range!.noteId, e.currentTarget)
                    }}
                    style={{
                      background: segment.range.color,
                      color: "inherit",
                      borderRadius: 2,
                      padding: "0 1px",
                      cursor: "pointer",
                    }}
                  >
                    {segment.text}
                  </mark>
                ) : (
                  splitIntoWords(segment.text).map((word, k) =>
                    isWordLikeSegment(word) ? (
                      <span
                        key={`${j}-${k}`}
                        className="cursor-pointer rounded-sm transition-colors hover:bg-white/10"
                        onMouseUp={(e) => {
                          if (!isTapGesture(pointerDownRef.current, { x: e.clientX, y: e.clientY })) return
                          const tapped = resolveWordTap(window.getSelection(), e.currentTarget)
                          if (tapped === null) return
                          e.stopPropagation()
                          handleWordTap(e, tapped, i)
                        }}
                      >
                        {word}
                      </span>
                    ) : (
                      word
                    ),
                  )
                ),
              )}
        </p>
      )
    },
    [anchoredNotes, openHighlightActions, handleWordTap],
  )

  // T2.4: one windowed row — bottom padding replaces the flex gap of the
  // non-virtualized list so spacing stays visually identical.
  const virtualItemContent = useCallback(
    (index: number) => (
      <div className="pb-6 text-pretty">{renderParagraph(paragraphs[index], index)}</div>
    ),
    [renderParagraph, paragraphs],
  )

  return (
    <div
      dir={direction}
      className="fixed inset-0 overflow-hidden transition-colors duration-300"
      style={
        {
          background: c.bg,
          color: c.text,
          "--reader-bg": c.bg,
          "--reader-surface": c.surface,
          "--reader-text": c.text,
          "--reader-muted": c.muted,
          "--reader-border": c.border,
        } as React.CSSProperties
      }
    >
      {/* Reading surface */}
      <div
        ref={contentRef}
        onClick={handleSurfaceTap}
        onMouseDown={(e) => {
          pointerDownRef.current = { x: e.clientX, y: e.clientY }
        }}
        // Capture phase: a word span's own mouseup calls `stopPropagation`, so
        // the trailing-click guard has to be armed before the bubble phase.
        // The flag is cleared on the next press so a gesture that never produced
        // a click cannot swallow a later, genuine tap.
        onMouseDownCapture={() => {
          suppressGestureClickRef.current = false
        }}
        onMouseUpCapture={() => {
          suppressGestureClickRef.current = true
        }}
        onTouchEndCapture={() => {
          suppressGestureClickRef.current = true
        }}
        onMouseUp={handleSelection}
        onTouchEnd={handleSelection}
        onScroll={handleScroll}
        onKeyDown={(e) => {
          // Same guard as the keyup path: Enter/Space pressed on a focused
          // control must reach that control, not toggle the chrome as well.
          if (e.target !== e.currentTarget) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleSurfaceTap()
          }
        }}
        onKeyUp={handleReaderKeyUp}
        tabIndex={0}
        role="region"
        aria-label={t('reader.content_area')}
        className="relative h-full w-full overflow-y-auto reader-scroll"
      >
        <article
          className="mx-auto max-w-2xl px-6 py-24 sm:px-8"
          style={{ fontSize: `${fontSize}px`, lineHeight: 1.9 }}
        >
          {/* FP-2.3: offline notice — the reader is showing the downloaded copy
              (or the last loaded page) because the network is unavailable. */}
          {!online ? (
            <div
              role="status"
              aria-live="polite"
              className="mb-8 flex items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
              style={{ borderColor: "var(--reader-border)", color: "var(--reader-muted)", background: "var(--reader-surface)" }}
            >
              <CloudOff className="size-4 shrink-0" />
              {t('reader.offline_mode')}
            </div>
          ) : null}
          <header className="mb-8 border-b pb-6" style={{ borderColor: "var(--reader-border)" }}>
            <p className="mb-1 text-sm" style={{ color: "var(--reader-muted)" }}>
              {book.author}
            </p>
            <h1 className="text-2xl font-bold" style={{ color: "var(--reader-text)" }}>
              {book.title}
            </h1>
            <p className="mt-3 text-sm font-semibold" style={{ color: "var(--reader-muted)" }}>
              {currentChapter ? `${t('reader.chapter_label')} — ${currentChapter.title}` : t('reader.chapter_label')}
            </p>
          </header>

          {isVirtualized ? (
            <VirtualizedParagraphList
              key={bookId ?? "book"}
              count={paragraphs.length}
              itemContent={virtualItemContent}
              onVisibleStartChange={handleVisibleStartChange}
              initialTopMostItemIndex={initialTopMostItemIndex}
              scrollParentRef={contentRef}
              virtuosoRef={virtuosoRef}
            />
          ) : (
            <div className="flex flex-col gap-6 text-pretty">
              {paragraphs.map((p, i) => renderParagraph(p, i))}
            </div>
          )}

          <p className="mt-12 text-center text-sm" style={{ color: "var(--reader-muted)" }}>
            {'— ' + t('reader.page') + ' ' + book.currentPage + ' —'}
          </p>
          {isFeatureEnabled('CONTENT_REPORTING') && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setShowReport(true)}
                className="text-xs text-muted-foreground underline-offset-2 hover:underline"
                style={{ color: "var(--reader-muted)" }}
              >
                {t('report.report_content')}
              </button>
            </div>
          )}
        </article>

        {/* Highlight selection tooltip (positioned within the scroll container) */}
        <HighlightOverlay
          open={overlay.open}
          position={{ top: overlay.top, left: overlay.left }}
          onHighlight={handleHighlight}
          onNote={handleOpenNoteComposer}
          onTranslate={handleTranslate}
          onListen={handleListen}
          onShare={handleShare}
        />

        {/* Note authoring popover (T2.3) */}
        <NoteComposer
          open={noteComposer.open}
          position={{ top: overlay.top, left: overlay.left }}
          onSave={handleSaveNote}
          onCancel={handleCancelNote}
        />

        {/* Tap-to-show actions for an existing painted highlight */}
        <HighlightActionsPopover
          open={highlightActions.open}
          position={{ top: highlightActions.top, left: highlightActions.left }}
          color={activeHighlightColor}
          onRecolor={handleRecolorHighlight}
          onDelete={handleDeleteHighlight}
        />

        {/* Translation panel (legacy) */}
        <TranslationPanel
          open={selectedText.length > 0 && !translationPopup.open}
          position={{ top: overlay.top, left: overlay.left }}
          selectedText={selectedText}
          translatedText={translatedText}
          isTranslating={isTranslating}
          error={translationError}
          audioUrls={audioUrls}
          sourceLanguage={sourceLanguage}
          phonetic={phonetic}
          onClose={clearTranslation}
        />

        {/* Translation popup (tap-to-translate) */}
        <TranslationPopup
          open={translationPopup.open}
          position={{ top: translationPopup.top, left: translationPopup.left }}
          translation={enhancedTranslation}
          isSaved={isWordSaved(translationPopup.text)}
          onClose={closeTranslationPopup}
          onSave={handleTranslationPopupSave}
          onDetails={handleTranslationPopupDetails}
        />

        {/* Word details — responsive: sheet on mobile, dialog on desktop */}
        {isDesktop ? (
          <WordDetailsPanel
            open={wordDetails.open}
            translation={enhancedTranslation}
            bookTitle={book.title}
            bookAuthor={book.author}
            sentence={wordDetails.sentence}
            chapter={currentChapter}
            page={book.currentPage}
            isSaved={isWordSaved(enhancedTranslation.selectedText)}
            saving={savingWord}
            onSave={isFeatureEnabled('VOCABULARY') ? handleWordDetailsSave : undefined}
            onRetry={handleWordDetailsRetry}
            onGoToReview={() => router.push('/vocabulary')}
            onClose={closeWordDetails}
          />
        ) : (
          <WordDetailsSheet
            open={wordDetails.open}
            translation={enhancedTranslation}
            bookTitle={book.title}
            bookAuthor={book.author}
            sentence={wordDetails.sentence}
            chapter={currentChapter}
            page={book.currentPage}
            isSaved={isWordSaved(enhancedTranslation.selectedText)}
            saving={savingWord}
            onSave={isFeatureEnabled('VOCABULARY') ? handleWordDetailsSave : undefined}
            onRetry={handleWordDetailsRetry}
            onGoToReview={() => router.push('/vocabulary')}
            onClose={closeWordDetails}
          />
        )}

        {/* Audio pronunciation controls */}
        <AudioControls
          open={audioControlsOpen}
          isPlaying={isPlaying}
          currentText={playingText}
          speed={speed}
          speedOptions={speedOptions}
          onPlayPause={() => playPronunciation(playingText, direction === 'rtl' ? 'ar' : undefined)}
          onStop={() => { stopAudio(); setAudioControlsOpen(false) }}
          onSpeedChange={setSpeed}
          onClose={() => { stopAudio(); setAudioControlsOpen(false) }}
        />
      </div>

      {/* Brightness dimmer */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 bg-black transition-opacity"
        style={{ opacity: dimOpacity }}
      />

      {/* Overlays */}
      <ReaderToolbar
        visible={chromeVisible}
        currentPage={book.currentPage}
        totalPages={book.totalPages}
        isBookmarked={isBookmarked}
        hasChapters={chapters.length > 0}
        onBack={handleBack}
        onToggleBookmark={handleToggleBookmark}
        onOpenSettings={() => setDrawer("settings")}
        onOpenBookmarks={() => setDrawer("bookmarks")}
        onOpenNotes={() => setDrawer("notes")}
        onOpenContents={() => setDrawer("contents")}
        onTranslateParagraph={handleTranslateParagraph}
      />

      {isFeatureEnabled('CONTENT_REPORTING') && (
        <ReportDialog
          open={showReport}
          onClose={() => setShowReport(false)}
          bookId={bookId ? parseInt(bookId, 10) : undefined}
        />
      )}

      <ReadingProgress
        currentPage={book.currentPage}
        totalPages={book.totalPages}
        emphasized={chromeVisible}
      />

      <ReaderSettings
        open={drawer === "settings"}
        theme={theme}
        presets={presets}
        fontSize={fontSize}
        brightness={brightness}
        onClose={closeDrawer}
        onThemeChange={setTheme}
        onFontSizeChange={setFontSize}
        onBrightnessChange={setBrightness}
      />

      <BookmarkList
        open={drawer === "bookmarks"}
        bookmarks={bookmarks}
        currentPage={book.currentPage}
        onClose={closeDrawer}
        onSelect={(bm) => {
          handleGoToPage(bm.page)
          closeDrawer()
        }}
        onRemove={handleRemoveBookmark}
      />

      <TocDrawer
        open={drawer === "contents"}
        chapters={chapters}
        activeStartIndex={currentChapter?.start_index}
        pages={hasBackendPages ? pages : []}
        onClose={closeDrawer}
        onSelect={(chapter) => {
          scrollToParagraph(chapter.start_index)
          closeDrawer()
        }}
      />

      <NotesPanel
        open={drawer === "notes"}
        notes={notes}
        onClose={closeDrawer}
        onSelect={(note) => {
          if (note.anchor) {
            // Windowed books: route through the virtualizer handle first.
            if (isVirtualized) {
              if (scrollToParagraph(note.anchor.paragraph_index)) {
                closeDrawer()
                return
              }
            } else {
              const el = contentRef.current?.querySelector(
                `[data-paragraph-index="${note.anchor.paragraph_index}"]`,
              )
              if (el) {
                el.scrollIntoView({ block: "center" })
                closeDrawer()
                return
              }
            }
          }
          handleGoToPage(note.page)
          closeDrawer()
        }}
        onRemove={handleRemoveNote}
      />

      <ParagraphTranslationSheet
        open={paragraphSheetOpen}
        paragraphText={paragraphRequestRef.current}
        targetLabel={translationTargetLabel}
        translatedText={translatedText}
        isTranslating={isTranslating}
        error={translationError}
        onClose={() => setParagraphSheetOpen(false)}
        onRetry={() => void translateText(paragraphRequestRef.current)}
      />
    </div>
  )
}