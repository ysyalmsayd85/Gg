"use client"

import { useState, useCallback } from "react"
import { motion } from "framer-motion"
import { Plus, MessageSquare, Pin, Archive, Settings, LogOut, Pencil, Trash2, Check, X, PinOff } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import type { ConversationData } from "@/lib/api/chat"
import { softSpring } from "@/lib/motion"
import { useLanguage } from "@/lib/hooks/use-language"
import { getIntlLocale } from "@/lib/i18n"
import { useSubscription } from "@/lib/hooks/use-subscription"
import { useFocusTrap } from "@/lib/hooks/use-focus-trap"

interface PremiumSidebarProps {
  open: boolean
  onClose: () => void
  onNewChat: () => void
  conversations?: ConversationData[]
  isLoadingConversations?: boolean
  activeConversationId?: string | null
  onSelectConversation?: (id: string) => void
  onRenameConversation?: (id: string, title: string) => void
  onTogglePin?: (id: string) => void
  onToggleArchive?: (id: string) => void
  onDeleteConversation?: (id: string) => void
  userName?: string
  userEmail?: string
  onSettings?: () => void
  onSignOut?: () => void
}

function formatTime(
  iso: string,
  t: (key: string, params?: Record<string, string | number>) => string,
  locale: string,
): string {
  const d = new Date(iso)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return t('bayan.now')
  if (diffMin < 60) return t('bayan.minutes_ago', { count: diffMin })
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return t('bayan.hours_ago', { count: diffHr })
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay < 7) return t('bayan.days_ago', { count: diffDay })
  return d.toLocaleDateString(locale)
}

export function PremiumSidebar({
  open,
  onClose,
  onNewChat,
  conversations = [],
  isLoadingConversations = false,
  activeConversationId,
  onSelectConversation,
  onRenameConversation,
  onTogglePin,
  onToggleArchive,
  onDeleteConversation,
  userName,
  userEmail,
  onSettings,
  onSignOut,
}: PremiumSidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState("")
  const { t, language } = useLanguage()
  const { tier } = useSubscription()
  // R6-01: the drawer had no keyboard affordances. Escape now closes it, Tab is
  // contained while it is open, and focus returns to whatever opened it.
  const { ref: drawerRef, handleKeyDown: handleDrawerKeyDown } = useFocusTrap<HTMLElement>(open, onClose)

  const sorted = [...conversations].sort((a, b) => {
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  })

  const handleStartRename = useCallback((conv: ConversationData) => {
    setEditingId(conv.id)
    setEditTitle(conv.title)
  }, [])

  const handleFinishRename = useCallback((id: string) => {
    if (editTitle.trim() && editTitle !== conversations.find(c => c.id === id)?.title) {
      onRenameConversation?.(id, editTitle.trim())
    }
    setEditingId(null)
    setEditTitle("")
  }, [editTitle, conversations, onRenameConversation])

  const handleCancelRename = useCallback(() => {
    setEditingId(null)
    setEditTitle("")
  }, [])

  return (
    <>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-30 bg-black/40"
          onClick={onClose}
        />
      )}

      <motion.aside
        initial={{ x: "-100%" }}
        animate={{ x: open ? 0 : "-100%" }}
        transition={softSpring}
        className="fixed inset-y-0 left-0 z-40 w-[85%] max-w-sm bg-card shadow-2xl"
        // D4-chat: the drawer was an unlabelled <aside> and, while translated
        // off-canvas, its buttons stayed in the tab order and reachable by
        // screen reader — a keyboard user tabbed into an invisible sidebar.
        role="dialog"
        aria-modal="true"
        aria-label={t('bayan.conversations')}
        ref={drawerRef}
        onKeyDown={handleDrawerKeyDown}
        // Hide the closed drawer from AT and the tab order. `inert` is the
        // declarative form (it also blocks pointer events); visibility:hidden
        // is the fallback for engines without inert support.
        inert={!open}
        style={open ? undefined : { visibility: 'hidden' }}
      >
        <div className="flex h-full flex-col">
          {/* User Profile */}
          <div className="border-b border-border p-5">
            <div className="flex items-center gap-3">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-indigo-500 text-lg font-bold text-white shadow-sm">
                {userName?.[0]?.toUpperCase() || "U"}
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">
                  {userName || "User"}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {userEmail || ""}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1">
              {/* D4-chat: axe serious — the `secondary` token pair measured
                  3.17:1 here (12px text needs 4.5:1). `outline` keeps the tier
                  legible without touching the global token. */}
              <Badge variant="outline">{tier || 'Free'}</Badge>
            </div>
          </div>

          {/* New Chat */}
          <div className="px-4 pt-4">
            <button
              onClick={() => { onNewChat(); onClose() }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-indigo-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:brightness-110 active:scale-[0.98]"
            >
              <Plus className="size-5" />
              New Chat
            </button>
          </div>

          {/* Conversation List */}
          <div className="mt-4 flex-1 overflow-y-auto px-4">
            {/* D4-chat: axe serious — /60 muted-foreground measured 2.47:1. */}
            <p className="mb-2 px-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Recent
            </p>
            <div className="space-y-1">
              {isLoadingConversations ? (
                <div data-testid="conversations-loading" className="flex items-center justify-center gap-2 py-6">
                  <span className="size-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                </div>
              ) : sorted.length === 0 ? (
                <p className="px-1 py-6 text-center text-sm text-muted-foreground">
                  No conversations yet
                </p>
              ) : (
                sorted.map((conv) => (
                  <div key={conv.id} className="group relative">
                    <button
                      onClick={() => { onSelectConversation?.(conv.id); onClose() }}
                      className={`flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-right transition-colors hover:bg-muted ${
                        activeConversationId === conv.id ? "bg-primary/5 ring-1 ring-primary/20" : ""
                      }`}
                    >
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                        {conv.is_pinned ? (
                          <Pin className="size-4 text-primary" />
                        ) : (
                          <MessageSquare className="size-4 text-primary" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        {editingId === conv.id ? (
                          <div className="flex items-center gap-1">
                            <input
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleFinishRename(conv.id)
                                if (e.key === 'Escape') handleCancelRename()
                              }}
                              className="flex-1 rounded-lg border border-primary px-2 py-1 text-sm outline-none"
                              autoFocus
                              onClick={(e) => e.stopPropagation()}
                            />
                            <button onClick={(e) => { e.stopPropagation(); handleFinishRename(conv.id) }} aria-label={t('aria.confirm_rename')} className="p-1 text-emerald-500">
                              <Check className="size-4" />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); handleCancelRename() }} aria-label={t('aria.cancel_rename')} className="p-1 text-destructive">
                              <X className="size-4" />
                            </button>
                          </div>
                        ) : (
                          <p className="truncate text-sm font-medium text-foreground">
                            {conv.title}
                          </p>
                        )}
                        <p className="truncate text-xs text-muted-foreground">
                          {formatTime(conv.updated_at, t, getIntlLocale(language))}
                        </p>
                      </div>
                      {conv.is_archived && (
                        <span className="shrink-0 text-[10px] text-muted-foreground/60">Archived</span>
                      )}
                    </button>
                    <div className="absolute left-1 top-1 hidden gap-0.5 group-hover:flex">
                      {editingId !== conv.id && (
                        <>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleStartRename(conv) }}
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted"
                            aria-label={t('aria.rename')}
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); onTogglePin?.(conv.id) }}
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted"
                            aria-label={conv.is_pinned ? t('aria.unpin') : t('aria.pin')}
                          >
                            {conv.is_pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); onToggleArchive?.(conv.id) }}
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted"
                            aria-label={conv.is_archived ? t('aria.unarchive') : t('aria.archive')}
                          >
                            <Archive className="size-3.5" />
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); onDeleteConversation?.(conv.id) }}
                            className="rounded-lg p-1.5 text-destructive transition-colors hover:bg-destructive/10"
                            aria-label={t('aria.delete_conversation')}
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Bottom actions */}
          <div className="border-t border-border p-4">
            <div className="flex items-center justify-between">
              <button onClick={() => { onSettings?.(); onClose() }} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted">
                <Settings className="size-4" />
                Settings
              </button>
              <button onClick={() => { onSignOut?.(); onClose() }} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-destructive transition-colors hover:bg-destructive/10">
                <LogOut className="size-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </motion.aside>
    </>
  )
}
