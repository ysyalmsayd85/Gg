"use client"

import { useCallback, useState, type RefObject } from "react"
import { toast } from "sonner"
import type { HighlightAnchor, Note } from "@/lib/types/reader"

export interface SelectionOverlayState {
  open: boolean
  top: number
  left: number
  text: string
  anchor?: HighlightAnchor
}

export interface NoteComposerState {
  open: boolean
  quote: string
  anchor?: HighlightAnchor
}

export interface HighlightActionsState {
  open: boolean
  noteId: string
  top: number
  left: number
}

interface ReaderSelectionDeps {
  contentRef: RefObject<HTMLDivElement | null>
  notes: Note[]
  onAddHighlight?: (quote: string, anchor?: HighlightAnchor) => void
  onAddNote?: (data: { quote: string; note?: string; color?: string }) => void
  onUpdateNoteColor?: (id: string, color: string) => void
  onRemoveNote?: (id: string) => void
  t: (key: string) => string
  translateText: (text: string, targetLanguage?: string, sourceLanguage?: string) => Promise<void>
  playPronunciation: (text: string, sourceLanguage?: string) => void
  direction: string
  setChromeVisible: (value: boolean | ((prev: boolean) => boolean)) => void
  setAudioControlsOpen: (open: boolean) => void
}

function getParagraphElement(node: Node | null): HTMLElement | null {
  const el = node instanceof Element ? node : node?.parentElement ?? null
  return el?.closest<HTMLElement>("[data-paragraph-index]") ?? null
}

// Offsets are computed on the logical text (DOM range toString), so they match
// String.prototype.slice indices for both LTR and RTL paragraphs.
function computeAnchorFromRange(range: Range): HighlightAnchor | null {
  const startEl = getParagraphElement(range.startContainer)
  const endEl = getParagraphElement(range.endContainer)
  if (!startEl || startEl !== endEl) return null
  const paragraphIndex = Number.parseInt(startEl.dataset.paragraphIndex ?? "", 10)
  if (!Number.isInteger(paragraphIndex) || paragraphIndex < 0) return null
  try {
    const pre = document.createRange()
    pre.selectNodeContents(startEl)
    pre.setEnd(range.startContainer, range.startOffset)
    const start = pre.toString().length
    pre.setEnd(range.endContainer, range.endOffset)
    const end = pre.toString().length
    if (end <= start) return null
    return { paragraph_index: paragraphIndex, start_offset: start, end_offset: end }
  } catch {
    return null
  }
}

/**
 * Selection, highlight and note-authoring subsystem of the reader. Owns the
 * selection tooltip (HighlightOverlay), the note composer (NoteComposer) and
 * the tap-to-edit popover (HighlightActionsPopover) — one consistent set of
 * transient UI states plus their handlers.
 */
export function useReaderSelection({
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
}: ReaderSelectionDeps) {
  const [overlay, setOverlay] = useState<SelectionOverlayState>({
    open: false,
    top: 0,
    left: 0,
    text: "",
  })
  const [noteComposer, setNoteComposer] = useState<NoteComposerState>({
    open: false,
    quote: "",
  })
  const [highlightActions, setHighlightActions] = useState<HighlightActionsState>({
    open: false,
    noteId: "",
    top: 0,
    left: 0,
  })

  const activeHighlightColor = notes.find((n) => n.id === highlightActions.noteId)?.color

  // Show the highlight tooltip above a text selection inside the reading area.
  const handleSelection = useCallback(() => {
    setHighlightActions((a) => (a.open ? { ...a, open: false } : a))
    const selection = window.getSelection()
    const container = contentRef.current
    if (!selection || selection.isCollapsed || !container) {
      setOverlay((o) => (o.open ? { ...o, open: false } : o))
      return
    }
    const text = selection.toString().trim()
    if (!text) {
      setOverlay((o) => (o.open ? { ...o, open: false } : o))
      return
    }
    const range = selection.getRangeAt(0)
    const rect = range.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) return
    // The tooltip is absolutely positioned inside the scroll container, so it
    // must be offset by scrollTop to land next to the selection (T2.3).
    setOverlay({
      open: true,
      top: rect.top - containerRect.top + container.scrollTop - 12,
      left: rect.left - containerRect.left + rect.width / 2,
      text,
      anchor: computeAnchorFromRange(range) ?? undefined,
    })
    // keep chrome hidden while a selection tooltip is active for a clean view
    setChromeVisible(false)
  }, [contentRef, setChromeVisible])

  const clearSelection = useCallback(() => {
    try {
      window.getSelection()?.removeAllRanges()
    } catch { /* ignore */ }
  }, [])

  const handleHighlight = useCallback(() => {
    if (overlay.text) {
      Promise.resolve(onAddHighlight?.(overlay.text, overlay.anchor)).catch(() => {
        toast.error(t("reader.save_failed"))
      })
    }
    clearSelection()
    setOverlay((o) => ({ ...o, open: false }))
  }, [overlay.text, overlay.anchor, onAddHighlight, clearSelection, t])

  // T2.3: "Note" opens the composer so the user can author the note text;
  // the quote-only save remains available by saving an empty note.
  const handleOpenNoteComposer = useCallback(() => {
    if (!overlay.text) return
    setOverlay((o) => ({ ...o, open: false }))
    setNoteComposer({ open: true, quote: overlay.text, anchor: overlay.anchor })
  }, [overlay.text, overlay.anchor])

  const handleSaveNote = useCallback(
    (note: string) => {
      const { quote } = noteComposer
      setNoteComposer((n) => ({ ...n, open: false }))
      if (!quote) return
      Promise.resolve(onAddNote?.({ quote, ...(note ? { note } : {}) })).catch(() => {
        toast.error(t("reader.save_failed"))
      })
      clearSelection()
    },
    [noteComposer.quote, onAddNote, clearSelection, t],
  )

  const handleCancelNote = useCallback(() => {
    setNoteComposer((n) => ({ ...n, open: false }))
    clearSelection()
  }, [clearSelection])

  const handleShare = useCallback(async () => {
    const text = overlay.text
    if (text) {
      try {
        if (navigator.share) {
          await navigator.share({ text })
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(text)
        }
      } catch { /* user cancelled or clipboard unavailable */ }
    }
    clearSelection()
    setOverlay((o) => ({ ...o, open: false }))
  }, [overlay.text, clearSelection])

  const handleTranslate = useCallback(() => {
    const text = overlay.text
    if (!text) return
    setOverlay((o) => ({ ...o, open: false }))
    translateText(text)
  }, [overlay.text, translateText])

  const handleListen = useCallback(() => {
    const text = overlay.text
    if (!text) return
    setOverlay((o) => ({ ...o, open: false }))
    playPronunciation(text, direction === "rtl" ? "ar" : undefined)
    setAudioControlsOpen(true)
  }, [overlay.text, playPronunciation, direction, setAudioControlsOpen])

  const openHighlightActions = useCallback(
    (noteId: string, markEl: HTMLElement) => {
      const container = contentRef.current
      if (!container) return
      const rect = markEl.getBoundingClientRect()
      const containerRect = container.getBoundingClientRect()
      // Same scrollTop compensation as the selection tooltip (T2.3).
      setHighlightActions({
        open: true,
        noteId,
        top: rect.top - containerRect.top + container.scrollTop - 12,
        left: rect.left - containerRect.left + rect.width / 2,
      })
    },
    [contentRef],
  )

  const handleRecolorHighlight = useCallback(
    (color: string) => {
      const id = highlightActions.noteId
      setHighlightActions((a) => ({ ...a, open: false }))
      if (!id) return
      Promise.resolve(onUpdateNoteColor?.(id, color)).catch(() => {
        toast.error(t("reader.save_failed"))
      })
    },
    [highlightActions.noteId, onUpdateNoteColor, t],
  )

  const handleDeleteHighlight = useCallback(() => {
    const id = highlightActions.noteId
    setHighlightActions((a) => ({ ...a, open: false }))
    if (!id) return
    Promise.resolve(onRemoveNote?.(id)).catch(() => {
      toast.error(t("reader.save_failed"))
    })
  }, [highlightActions.noteId, onRemoveNote, t])

  // The selection tooltip's transient layers close greedily in the reverse
  // order they were opened (composer → highlight actions → overlay). Returns
  // true when a layer claimed the tap so the chrome does not toggle.
  const consumeSurfaceTap = useCallback(() => {
    if (noteComposer.open) {
      setNoteComposer((n) => ({ ...n, open: false }))
      return true
    }
    if (highlightActions.open) {
      setHighlightActions((a) => ({ ...a, open: false }))
      return true
    }
    if (overlay.open) {
      setOverlay((o) => ({ ...o, open: false }))
      return true
    }
    return false
  }, [noteComposer.open, highlightActions.open, overlay.open])

  // Close the selection layers when a word tap takes over (e.g. translation).
  const closeSelectionPopovers = useCallback(() => {
    setOverlay((o) => (o.open ? { ...o, open: false } : o))
    setHighlightActions((a) => (a.open ? { ...a, open: false } : a))
  }, [])

  return {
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
    consumeSurfaceTap,
    closeSelectionPopovers,
  }
}