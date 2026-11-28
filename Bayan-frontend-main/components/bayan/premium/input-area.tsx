"use client"

import { useRef, useState, useCallback, type FormEvent, type KeyboardEvent } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Mic, SendHorizontal, Square, StopCircle, BookMarked, SlidersHorizontal, X } from "lucide-react"
import { useRTL } from "@/lib/hooks/use-rtl"
import { useLanguage } from "@/lib/hooks/use-language"
import { ImageUploadButton } from "./image-upload-button"
import { ImagePreview, type PendingImage } from "./image-preview"
import type { ChatImage, BookThumbnail } from "../types"
import type { ImageUploadResponse } from "@/lib/api/chat"
import { booksApi } from "@/lib/api/books"

interface PremiumInputAreaProps {
  value: string
  onChange: (value: string) => void
  onSend: (images: ChatImage[]) => void
  disabled?: boolean
  isStreaming?: boolean
  onCancel?: () => void
  placeholder?: string
  maxLength?: number
  isRecording?: boolean
  onToggleRecording?: () => void
  voiceSupported?: boolean
  systemContext?: string
  onSystemContextChange?: (value: string) => void
  attachedBook?: BookThumbnail | null
  onAttachBook?: (book: BookThumbnail) => void
  onClearBook?: () => void
}

export function PremiumInputArea({
  value,
  onChange,
  onSend,
  disabled,
  isStreaming,
  onCancel,
  placeholder,
  maxLength = 2000,
  isRecording = false,
  onToggleRecording,
  voiceSupported,
  systemContext,
  onSystemContextChange,
  attachedBook,
  onAttachBook,
  onClearBook,
}: PremiumInputAreaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([])
  const [showContext, setShowContext] = useState(false)
  const [showBookSearch, setShowBookSearch] = useState(false)
  const [bookQuery, setBookQuery] = useState('')
  const [bookResults, setBookResults] = useState<BookThumbnail[]>([])
  const [bookSearching, setBookSearching] = useState(false)
  const charCount = value.length
  const overLimit = charCount > maxLength
  const { direction } = useRTL()
  const { t } = useLanguage()
  const resolvedPlaceholder = placeholder ?? t('bayan.input_placeholder')

  const handleBookSearch = useCallback(async (q: string) => {
    setBookQuery(q)
    if (!q.trim()) {
      setBookResults([])
      return
    }
    setBookSearching(true)
    try {
      const res = await booksApi.search({ q: q.trim(), page_size: 6 })
      const items = (res.data as { items?: Array<{ id: number; title: string; author: string; cover_url?: string }> }).items ?? []
      setBookResults(items.map((b) => ({ id: String(b.id), title: b.title, author: b.author, cover: b.cover_url || '' })))
    } catch {
      setBookResults([])
    } finally {
      setBookSearching(false)
    }
  }, [])

  const handleImageUpload = useCallback((result: ImageUploadResponse) => {
    const tempId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    setPendingImages((prev) => [
      ...prev,
      { tempId, preview: result.url, uploading: false, uploaded: result },
    ])
  }, [])

  const handleImageError = useCallback((_message: string) => {
    // error is handled within the button; no-op here
  }, [])

  const handleRemoveImage = useCallback((tempId: string) => {
    setPendingImages((prev) => prev.filter((img) => img.tempId !== tempId))
  }, [])

  const clearPendingImages = useCallback(() => {
    setPendingImages([])
  }, [])

  const handleSubmit = useCallback(
    (event: FormEvent) => {
      event.preventDefault()
      if ((!value.trim() && pendingImages.length === 0) || disabled || overLimit) return
      const images: ChatImage[] = pendingImages
        .filter((img) => img.uploaded)
        .map((img) => img.uploaded!)
      onSend(images)
      clearPendingImages()
    },
    [value, pendingImages, disabled, overLimit, onSend, clearPendingImages],
  )

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      if ((!value.trim() && pendingImages.length === 0) || disabled || overLimit) return
      const images: ChatImage[] = pendingImages
        .filter((img) => img.uploaded)
        .map((img) => img.uploaded!)
      onSend(images)
      clearPendingImages()
    }
  }

  function handleInput() {
    const el = textareaRef.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, 8 * 24)}px`
  }

  const canSend = (value.trim().length > 0 || pendingImages.length > 0) && !disabled && !overLimit

  return (
    <div className="relative flex flex-col gap-2">
      <ImagePreview images={pendingImages} onRemove={handleRemoveImage} />

      {/* Attached book chip */}
      {attachedBook && (
        <div className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-1.5 text-sm">
          <BookMarked className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 truncate text-foreground">
            {attachedBook.title}
            <span className="text-muted-foreground"> — {attachedBook.author}</span>
          </span>
          <button
            type="button"
            onClick={() => onClearBook?.()}
            className="flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
            aria-label={t('aria.remove_attachment')}
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Book attach popover */}
      <AnimatePresence>
        {showBookSearch && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="rounded-2xl border border-border bg-card p-3 shadow-lg"
          >
            <div className="mb-2 flex items-center gap-2">
              <input
                autoFocus
                value={bookQuery}
                onChange={(e) => handleBookSearch(e.target.value)}
                placeholder={t('bayan.attach_book_search')}
                className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-foreground outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setShowBookSearch(false)}
                className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
                aria-label={t('aria.close')}
              >
                <X className="size-4" />
              </button>
            </div>
            {bookSearching ? (
              <p className="py-2 text-center text-xs text-muted-foreground">{t('common.loading')}</p>
            ) : bookResults.length === 0 ? (
              <p className="py-2 text-center text-xs text-muted-foreground">{t('bayan.no_results')}</p>
            ) : (
              <ul className="max-h-56 space-y-1 overflow-y-auto">
                {bookResults.map((b) => (
                  <li key={b.id}>
                    <button
                      type="button"
                      onClick={() => { onAttachBook?.(b); setShowBookSearch(false); setBookQuery(''); setBookResults([]) }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-sm hover:bg-accent"
                    >
                      <BookMarked className="size-4 shrink-0 text-primary" />
                      <span className="min-w-0 flex-1 truncate">
                        {b.title}
                        <span className="text-muted-foreground"> — {b.author}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* AI context panel */}
      <AnimatePresence>
        {showContext && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="rounded-2xl border border-border bg-card p-3 shadow-lg"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold text-foreground">{t('bayan.ai_context_title')}</span>
              <button
                type="button"
                onClick={() => setShowContext(false)}
                className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
                aria-label={t('aria.close')}
              >
                <X className="size-4" />
              </button>
            </div>
            <textarea
              value={systemContext ?? ''}
              onChange={(e) => onSystemContextChange?.(e.target.value)}
              rows={3}
              placeholder={t('bayan.ai_context_placeholder')}
              className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <form
        onSubmit={handleSubmit}
        role="form"
        aria-label={t('bayan.chat_form_label')}
        className="flex items-end gap-2 rounded-[28px] border border-border bg-card px-3 py-2 shadow-sm transition-shadow focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.1)]"
      >
        <div className="relative flex-1">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onInput={handleInput}
            onKeyDown={handleKeyDown}
            rows={1}
            dir={direction}
            placeholder={resolvedPlaceholder}
            disabled={disabled || isStreaming}
            maxLength={maxLength + 100}
            aria-label={resolvedPlaceholder}
            aria-describedby={charCount > 0 ? 'chat-char-count' : undefined}
            className="max-h-[192px] min-h-[44px] w-full resize-none bg-transparent px-2 py-2.5 text-[15px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground"
          />
          {charCount > 0 && (
            <span id="chat-char-count" className={`absolute bottom-1 left-2 text-[10px] ${overLimit ? "text-destructive" : "text-muted-foreground"}`}>
              {charCount}/{maxLength}
            </span>
          )}
        </div>

        {!isStreaming && (
          <>
            <button
              type="button"
              onClick={() => setShowContext((v) => !v)}
              className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-colors ${showContext || systemContext ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted'}`}
              aria-label={t('bayan.ai_context_title')}
            >
              <SlidersHorizontal className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowBookSearch((v) => !v)}
              className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-colors ${showBookSearch || attachedBook ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted'}`}
              aria-label={t('bayan.attach_book')}
            >
              <BookMarked className="size-5" />
            </button>
            <ImageUploadButton
              onUpload={handleImageUpload}
              onError={handleImageError}
              disabled={disabled}
            />
          </>
        )}

        {isStreaming ? (
          <button
            type="button"
            onClick={onCancel}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive text-white dark:text-neutral-900 shadow-sm transition-all hover:opacity-90 active:scale-95"
            aria-label={t('aria.stop_generating')}
          >
            <Square className="size-5 fill-current" />
          </button>
        ) : canSend ? (
          <motion.button
            type="submit"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-all hover:brightness-110 active:scale-90"
            aria-label={t('aria.send_message')}
          >
            <SendHorizontal className="size-5 -scale-x-100" />
          </motion.button>
        ) : (
          voiceSupported !== false && (
            <button
              type="button"
              onClick={onToggleRecording}
              className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-colors ${
                isRecording
                  ? "bg-destructive text-white dark:text-neutral-900 animate-pulse"
                  : "text-muted-foreground hover:bg-muted"
              }`}
              aria-label={isRecording ? t('aria.stop_recording') : t('aria.voice_input')}
            >
              {isRecording ? <StopCircle className="size-5" /> : <Mic className="size-5" />}
            </button>
          )
        )}
      </form>
    </div>
  )
}
