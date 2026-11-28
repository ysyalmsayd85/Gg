"use client"

import { memo, useState, useCallback, useEffect, useRef, type ComponentType } from "react"
import Image from "next/image"
import { motion } from "framer-motion"
import { Copy, Check, Sparkles, ThumbsUp, ThumbsDown, Bookmark, Share2, ChevronDown, Trash2, Pencil, X } from "lucide-react"
import type { ChatMessageData } from "../types"
import type { MarkdownRendererProps } from "../markdown-renderer"
import { chatApi, type ReactionType } from "@/lib/api/chat"
import { useLanguage } from "@/lib/hooks/use-language"
import { getIntlLocale } from "@/lib/i18n"

const LONG_MSG_HEIGHT = 320

interface PremiumMessageBubbleProps {
  message: ChatMessageData
  isLastMessage?: boolean
  isStreaming?: boolean
  searchQuery?: string
  /** Occurrence index of the active search match within this message. */
  activeMatchOccurrence?: number | null
  onEditMessage?: (id: string, text: string) => void
  onDeleteMessage?: (id: string) => void
}

function formatTime(ts?: string, t?: (key: string, params?: Record<string, string | number>) => string, locale?: string) {
  if (!ts) return ""
  const d = new Date(ts)
  const now = new Date()
  const diff = now.getTime() - d.getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return t ? t('bayan.now') : "Just now"
  if (mins < 60) return t ? t('bayan.minutes_ago', { count: mins }) : `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return t ? t('bayan.hours_ago', { count: hours }) : `${hours}h ago`
  return d.toLocaleDateString(locale ?? "en-US", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
}

/**
 * Splits a plain-text segment around query matches. Occurrence ordinals come
 * from the shared `counter` so they stay aligned with the match indices
 * computed by use-ai-chat over the full message content.
 */
function highlightPlain(
  text: string,
  lowerQuery: string,
  counter: { count: number },
): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  let remaining = text
  while (remaining.length > 0) {
    const idx = remaining.toLowerCase().indexOf(lowerQuery)
    if (idx === -1) {
      nodes.push(<span key={`s-${counter.count}-${nodes.length}`}>{remaining}</span>)
      break
    }
    if (idx > 0) nodes.push(<span key={`s-${counter.count}-${nodes.length}`}>{remaining.slice(0, idx)}</span>)
    const occurrence = counter.count++
    nodes.push(
      <mark key={`m-${occurrence}`} data-search-match={occurrence} className="rounded-sm bg-yellow-300/70 px-0.5 text-black">
        {remaining.slice(idx, idx + lowerQuery.length)}
      </mark>,
    )
    remaining = remaining.slice(idx + lowerQuery.length)
  }
  return nodes
}

export const PremiumMessageBubble = memo(function PremiumMessageBubble({
  message,
  isLastMessage: _isLastMessage,
  isStreaming: _isStreaming,
  searchQuery,
  activeMatchOccurrence,
  onEditMessage,
  onDeleteMessage,
}: PremiumMessageBubbleProps) {
  const { t, language } = useLanguage()
  const isUser = message.role === "user"
  const [copied, setCopied] = useState(false)
  const [showActions, setShowActions] = useState(false)
  const [liked, setLiked] = useState(message.reaction === "like")
  const [disliked, setDisliked] = useState(message.reaction === "dislike")
  const [bookmarked, setBookmarked] = useState(message.bookmarked ?? false)
  const [expanded, setExpanded] = useState(false)
  const [isLong, setIsLong] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(message.content)
  const contentRef = useRef<HTMLDivElement>(null)

  // Lazy-load react-markdown (and its rehype/remark deps) only when an
  // assistant message actually needs to render markdown, keeping it out of
  // the initial chat chunk. The fallback below renders plain text so the
  // first paint doesn't block on the ~50 KB markdown parser.
  const [Markdown, setMarkdown] = useState<ComponentType<MarkdownRendererProps> | null>(null)
  useEffect(() => {
    let active = true
    Promise.resolve(import('../markdown-renderer')).then((mod) => {
      if (active) setMarkdown(() => mod.MarkdownRenderer)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (contentRef.current) {
      setIsLong(contentRef.current.scrollHeight > LONG_MSG_HEIGHT)
    }
  }, [message.content])

  // T3.1: scroll the active search match into view when it lands here.
  useEffect(() => {
    if (activeMatchOccurrence == null) return
    const el = contentRef.current?.querySelector(
      `[data-search-match="${activeMatchOccurrence}"]`,
    )
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ block: "center" })
    }
  }, [activeMatchOccurrence])

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* ignore */ }
  }, [message.content])

  const handleShare = useCallback(async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: message.content })
        return
      } catch { /* cancelled or unsupported — fall back to copy */ }
    }
    await handleCopy()
  }, [message.content, handleCopy])

  // T3.4: reactions persist server-side, so they are only offered on messages
  // the backend knows about (streamed ones get reconciled ids on stream done).
  const hasServerId = !message.isLocal

  const persistReaction = useCallback(
    async (type: ReactionType, active: boolean) => {
      if (!hasServerId) return
      try {
        if (active) await chatApi.reactToMessage(message.id, type)
        else await chatApi.removeMessageReaction(message.id, type)
      } catch {
        setLiked(message.reaction === "like")
        setDisliked(message.reaction === "dislike")
        setBookmarked(message.bookmarked ?? false)
      }
    },
    [hasServerId, message.id, message.reaction, message.bookmarked],
  )

  const handleLike = useCallback(() => {
    const next = !liked
    setLiked(next)
    if (next) setDisliked(false)
    void persistReaction("like", next)
  }, [liked, persistReaction])

  const handleDislike = useCallback(() => {
    const next = !disliked
    setDisliked(next)
    if (next) setLiked(false)
    void persistReaction("dislike", next)
  }, [disliked, persistReaction])

  const handleBookmark = useCallback(() => {
    const next = !bookmarked
    setBookmarked(next)
    void persistReaction("bookmark", next)
  }, [bookmarked, persistReaction])

  const handleDelete = useCallback(() => {
    if (onDeleteMessage) onDeleteMessage(message.id)
  }, [onDeleteMessage, message.id])

  const handleEditSave = useCallback(() => {
    if (onEditMessage) onEditMessage(message.id, draft)
    setEditing(false)
  }, [onEditMessage, message.id, draft])

  const handleEditCancel = useCallback(() => {
    setDraft(message.content)
    setEditing(false)
  }, [message.content])

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 30 }}
      className={`flex w-full gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
      onClick={() => setShowActions(!showActions)}
    >
      {!isUser && (
        <div className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-indigo-500 text-[10px] font-bold text-white shadow-sm">
          <Sparkles className="size-4" />
        </div>
      )}

      <div className={`flex max-w-[80%] flex-col gap-1 md:max-w-[70%] ${isUser ? "items-end" : "items-start"}`}>
        {!isUser && (
          <div className="flex items-center gap-2 px-1">
            <span className="text-[11px] font-medium text-primary">Bayan</span>
            <span className="text-[10px] text-muted-foreground/60">{formatTime(message.createdAt || message.timestamp, t, getIntlLocale(language))}</span>
          </div>
        )}

        <div
          ref={contentRef}
          className={`rounded-[22px] px-4 py-3 text-[15px] leading-relaxed ${
            isUser
              ? "bg-primary text-white rounded-br-[4px]"
              : "border border-border bg-card text-foreground shadow-sm rounded-bl-[4px]"
          } ${!expanded && isLong ? "max-h-[320px] overflow-hidden" : ""}`}
        >
          {message.images && message.images.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {message.images.map((img) => (
                <div key={img.id} className="relative overflow-hidden rounded-lg border border-white/20">
                  <Image
                    src={img.url}
                    alt={img.alt || t('bayan.image_uploaded_alt')}
                    width={Math.min(img.width, 256)}
                    height={Math.min(img.height, 256)}
                    className="object-cover"
                    unoptimized
                  />
                </div>
              ))}
            </div>
          )}

          {isUser ? (
            editing ? (
              <div className="flex w-full flex-col gap-2">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={3}
                  dir={language === 'ar' || language === 'ur' ? 'rtl' : 'ltr'}
                  className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-[15px] leading-relaxed text-foreground outline-none focus:border-primary"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleEditCancel}
                    className="flex size-8 items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors hover:bg-accent"
                    aria-label={t('aria.cancel_edit')}
                  >
                    <X className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleEditSave}
                    className="flex size-8 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-colors hover:brightness-110"
                    aria-label={t('aria.save_edit')}
                  >
                    <Check className="size-4" />
                  </button>
                </div>
              </div>
            ) : (
              <p className="whitespace-pre-wrap text-pretty break-words">
                {searchQuery?.trim()
                  ? highlightPlain(message.content, searchQuery.trim().toLowerCase(), { count: 0 })
                  : message.content}
              </p>
            )
          ) : (
            <div className="relative" aria-live={message.streaming ? "polite" : undefined}>
              {Markdown ? (
                <Markdown
                  content={message.content}
                  searchQuery={searchQuery}
                  streaming={message.streaming}
                />
              ) : (
                <p className="whitespace-pre-wrap text-pretty break-words">
                  {searchQuery?.trim()
                    ? highlightPlain(message.content, searchQuery.trim().toLowerCase(), { count: 0 })
                    : message.content}
                </p>
              )}
            </div>
          )}

          {message.books && message.books.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-3">
              {message.books.map((book) => (
                <li key={book.id}>
                  <div className="flex w-24 flex-col gap-1.5">
                    <div className="relative aspect-2/3 w-24 overflow-hidden rounded-lg border border-border bg-muted shadow-md">
                      <Image
                        src={book.cover || "/placeholder.svg"}
                        alt={book.title}
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    </div>
                    <p className="line-clamp-2 text-[0.7rem] font-semibold leading-tight text-foreground">
                      {book.title}
                    </p>
                    <p className="line-clamp-1 text-[0.65rem] text-muted-foreground">{book.author}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {isLong && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 text-xs text-primary transition-colors hover:text-primary/80 mt-1"
          >
            {expanded ? t('bayan.collapse') : t('bayan.read_more')}
            <ChevronDown className={`size-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
        )}

        {!isUser && !message.streaming && showActions && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 rounded-2xl bg-muted p-1"
          >
            <button onClick={handleCopy} className="flex size-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-card" aria-label={t('aria.copy_message')}>
              {copied ? <Check className="size-4 text-emerald-500" /> : <Copy className="size-4" />}
            </button>
            <button onClick={handleLike} disabled={!hasServerId} className={`flex size-8 items-center justify-center rounded-xl transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-40 ${liked ? "text-emerald-500" : "text-muted-foreground"}`} aria-label={t('aria.like')} aria-disabled={!hasServerId}>
              <ThumbsUp className="size-4" />
            </button>
            <button onClick={handleDislike} disabled={!hasServerId} className={`flex size-8 items-center justify-center rounded-xl transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-40 ${disliked ? "text-destructive" : "text-muted-foreground"}`} aria-label={t('aria.dislike')} aria-disabled={!hasServerId}>
              <ThumbsDown className="size-4" />
            </button>
            <button onClick={handleBookmark} disabled={!hasServerId} className={`flex size-8 items-center justify-center rounded-xl transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-40 ${bookmarked ? "text-yellow-500" : "text-muted-foreground"}`} aria-label={t('aria.bookmark_message')} aria-disabled={!hasServerId}>
              <Bookmark className="size-4" />
            </button>
            <button onClick={handleShare} className="flex size-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-card" aria-label={t('aria.share_message')}>
              <Share2 className="size-4" />
            </button>
            <button onClick={handleDelete} className="flex size-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-card hover:text-destructive" aria-label={t('aria.delete_message')}>
              <Trash2 className="size-4" />
            </button>
          </motion.div>
        )}

        {isUser && !message.streaming && !editing && showActions && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 rounded-2xl bg-muted p-1"
          >
            <button onClick={() => { setDraft(message.content); setEditing(true) }} className="flex size-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-card" aria-label={t('aria.edit_message')}>
              <Pencil className="size-4" />
            </button>
            <button onClick={handleDelete} className="flex size-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-card hover:text-destructive" aria-label={t('aria.delete_message')}>
              <Trash2 className="size-4" />
            </button>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
})
