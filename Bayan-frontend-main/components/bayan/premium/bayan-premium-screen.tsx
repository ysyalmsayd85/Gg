"use client"

import { useCallback, useState } from "react"
import { AnimatePresence } from "framer-motion"
import { toast } from "sonner"
import { useLanguage } from "@/lib/hooks/use-language"
import { PremiumHeader } from "./header"
import { PremiumSidebar } from "./sidebar"
import { PremiumInputArea } from "./input-area"
import { PremiumMessageBubble } from "./message-bubble"
import { PremiumTypingIndicator } from "./typing-indicator"
import { PremiumWelcomeScreen } from "./welcome-screen"
import { PremiumQuickActions } from "./quick-actions"
import { SearchBarRow } from "./search-bar-row"
import { ErrorBanner } from "./error-banner"
import { RenameConversationModal } from "./rename-conversation-modal"
import { ConfirmDialog } from "./confirm-dialog"
import type { ChatMessageData, SearchMatch, BookThumbnail } from "../types"
import type { ConversationData } from "@/lib/api/chat"

interface BayanPremiumScreenProps {
  messages: ChatMessageData[]
  inputValue: string
  onInputChange: (value: string) => void
  onSend: (images: import("../types").ChatImage[]) => void
  isRecording: boolean
  onToggleRecording: () => void
  onSelectPrompt: (prompt: string) => void
  online?: boolean
  onCancelStream?: () => void
  onNewChat?: () => void
  onRegenerate?: () => void
  isStreaming?: boolean
  isLoadingHistory?: boolean
  isLoadingConversations?: boolean
  userName?: string
  userEmail?: string
  conversations?: ConversationData[]
  activeConversationId?: string | null
  onSelectConversation?: (id: string) => void
  onRenameConversation?: (id: string, title: string) => void
  onTogglePin?: (id: string) => void
  onToggleArchive?: (id: string) => void
  onDeleteConversation?: (id: string) => void
  onClearHistory?: () => void
  error?: string | null
  onClearError?: () => void
  onRetry?: () => void
  voiceSupported?: boolean
  onStartVoiceInput?: () => Promise<string | null>
  onStopVoiceInput?: () => void
  searchQuery?: string
  searchMatches?: SearchMatch[]
  activeMatch?: SearchMatch | null
  activeSearchIndex?: number
  onSetSearch?: (q: string) => void
  onGoToNextMatch?: () => void
  onGoToPrevMatch?: () => void
  onSendMessage?: (text: string) => void
  onLogout?: () => void
  onSettings?: () => void
  onEditMessage?: (id: string, text: string) => void
  onDeleteMessage?: (id: string) => void
  systemContext?: string
  onSystemContextChange?: (value: string) => void
  attachedBook?: BookThumbnail | null
  onAttachBook?: (book: BookThumbnail) => void
  onClearBook?: () => void
}

export function BayanPremiumScreen({
  messages,
  inputValue,
  onInputChange,
  onSend,
  isRecording,
  onToggleRecording,
  onSelectPrompt,
  onCancelStream,
  onNewChat,
  onRegenerate,
  onClearHistory,
  isStreaming = false,
  isLoadingHistory = false,
  isLoadingConversations = false,
  userName,
  userEmail,
  conversations,
  activeConversationId,
  onSelectConversation,
  onRenameConversation,
  onTogglePin,
  onToggleArchive,
  onDeleteConversation,
  error,
  onClearError,
  onRetry,
  voiceSupported,
  onStartVoiceInput: _onStartVoiceInput,
  onStopVoiceInput: _onStopVoiceInput,
  searchQuery,
  searchMatches = [],
  activeMatch,
  activeSearchIndex = 0,
  onSetSearch,
  onGoToNextMatch,
  onGoToPrevMatch,
  onSendMessage,
  onLogout,
  onSettings,
  onEditMessage,
  onDeleteMessage,
  systemContext,
  onSystemContextChange,
  attachedBook,
  onAttachBook,
  onClearBook,
  online,
}: BayanPremiumScreenProps) {
  const { t } = useLanguage()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [renameModal, setRenameModal] = useState(false)
  const [confirmModal, setConfirmModal] = useState<{ message: string; onConfirm: () => void } | null>(null)

  const isTyping = isStreaming && messages.length > 0 && messages[messages.length - 1].role === "assistant" && !messages[messages.length - 1].content
  const lastAssistantContent = messages.length > 0 && messages[messages.length - 1].role === "assistant"
    ? messages[messages.length - 1].content
    : ""

  const activeConv = conversations?.find(c => c.id === activeConversationId)

  const handleShareClipboard = useCallback((text: string) => {
    if (!text) return
    void navigator.clipboard
      .writeText(text)
      .then(() => toast.success(t("common.copied") ?? "Copied"))
      .catch(() => {
        /* clipboard unavailable */
      })
  }, [t])

  const handleMenuAction = (action: string) => {
    if (!activeConversationId) return
    switch (action) {
      case "rename":
        setRenameModal(true)
        break
      case "delete":
        setConfirmModal({
          message: t("bayan.confirm_delete_conversation") ?? "Delete this conversation?",
          onConfirm: () => onDeleteConversation?.(activeConversationId),
        })
        break
      case "archive":
        onToggleArchive?.(activeConversationId)
        break
      case "pin":
        onTogglePin?.(activeConversationId)
        break
      case "clear":
        setConfirmModal({
          message: t("bayan.confirm_clear_messages") ?? "Clear all messages?",
          onConfirm: () => onClearHistory?.(),
        })
        break
      case "share": {
        const text = messages.map(m => `${m.role === "user" ? "You" : "AI"}: ${m.content}`).join("\n\n")
        if (navigator.share) {
          navigator.share({ title: "Bayan Chat", text }).catch(() => {
            // Share sheet dismissed/cancled — fall through to clipboard copy.
            handleShareClipboard(text)
          })
        } else {
          handleShareClipboard(text)
        }
        break
      }
      case "export": {
        const lines = messages.map(m => `[${m.role}] ${m.content}`)
        const blob = new Blob([lines.join("\n\n")], { type: "text/plain" })
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `bayan-chat-${new Date().toISOString().split("T")[0]}.txt`
        a.click()
        URL.revokeObjectURL(url)
        break
      }
    }
  }

  return (
    <div className="relative flex h-dvh flex-col bg-background">
      <PremiumHeader
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        onSearch={() => setSearchOpen(!searchOpen)}
        onMenuAction={handleMenuAction}
        title={activeConv?.title ?? "Bayan"}
        subtitle={isStreaming ? "Generating..." : online !== false ? "Online" : "Offline"}
        online={online}
      />

      {searchOpen && (
        <SearchBarRow
          query={searchQuery ?? ""}
          onQueryChange={(q) => onSetSearch?.(q)}
          matchCount={searchMatches.length}
          activeIndex={activeSearchIndex}
          onGoToPrevMatch={onGoToPrevMatch}
          onGoToNextMatch={onGoToNextMatch}
          onClose={() => setSearchOpen(false)}
        />
      )}

      {error && (
        <ErrorBanner message={error} onRetry={onRetry} onDismiss={onClearError} />
      )}

      <PremiumSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNewChat={() => onNewChat?.()}
        userName={userName}
        userEmail={userEmail}
        conversations={conversations}
        isLoadingConversations={isLoadingConversations}
        activeConversationId={activeConversationId}
        onSelectConversation={onSelectConversation}
        onRenameConversation={onRenameConversation}
        onTogglePin={onTogglePin}
        onToggleArchive={onToggleArchive}
        onDeleteConversation={onDeleteConversation}
        onSettings={onSettings}
        onSignOut={onLogout}
      />

      {/* D4-chat: this scroll container had no tab stop. On the empty state it
          holds no focusable content, so axe flagged it serious
          (scrollable-region-focusable): a keyboard user could not scroll the
          transcript back through history. It is a labelled region. */}
      <div
        className="chat-scrollbar relative flex-1 overflow-y-auto"
        role="region"
        aria-label={t('aria.chat_messages')}
        tabIndex={0}
      >
        {isLoadingHistory ? (
          <div className="flex items-center justify-center py-20">
            <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : messages.length === 0 ? (
          <PremiumWelcomeScreen
            onSelectPrompt={onSelectPrompt}
            userName={userName}
          />
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6" role="log" aria-live="polite">
            <AnimatePresence initial={false}>
              {messages.map((message, i) => (
                <PremiumMessageBubble
                  key={message.id}
                  message={message}
                  isLastMessage={i === messages.length - 1}
                  isStreaming={isStreaming}
                  searchQuery={searchQuery}
                  activeMatchOccurrence={
                    activeMatch && message.id === activeMatch.messageId ? activeMatch.index : null
                  }
                  onEditMessage={onEditMessage}
                  onDeleteMessage={onDeleteMessage}
                />
              ))}
            </AnimatePresence>

            {isTyping && <PremiumTypingIndicator />}

            {!isTyping && lastAssistantContent && !isStreaming && (
              <PremiumQuickActions
                isVisible={true}
                onRegenerate={onRegenerate}
                onContinue={() => {
                  const lastUser = [...messages].reverse().find(m => m.role === "user")
                  if (lastUser) onSendMessage?.(t("bayan.instruction_continue", { content: lastUser.content }))
                }}
                onImprove={() => onSendMessage?.(t("bayan.instruction_improve"))}
                onShorter={() => onSendMessage?.(t("bayan.instruction_shorter"))}
                onLonger={() => onSendMessage?.(t("bayan.instruction_longer"))}
              />
            )}
          </div>
        )}
      </div>

      <div className="mx-auto w-full max-w-3xl px-4 pb-4 pt-2">
        <PremiumInputArea
          value={inputValue}
          onChange={onInputChange}
          onSend={(images) => onSend(images)}
          disabled={isLoadingHistory}
          isStreaming={isStreaming}
          onCancel={onCancelStream}
          placeholder={t("bayan.input_placeholder")}
          maxLength={2000}
          isRecording={isRecording}
          onToggleRecording={onToggleRecording}
          voiceSupported={voiceSupported}
          systemContext={systemContext}
          onSystemContextChange={onSystemContextChange}
          attachedBook={attachedBook}
          onAttachBook={onAttachBook}
          onClearBook={onClearBook}
        />
      </div>

      {renameModal && activeConversationId && (
        <RenameConversationModal
          initialTitle={activeConv?.title ?? ""}
          onRename={(title) => {
            onRenameConversation?.(activeConversationId, title)
            setRenameModal(false)
          }}
          onClose={() => setRenameModal(false)}
        />
      )}

      {confirmModal && (
        <ConfirmDialog
          message={confirmModal.message}
          onConfirm={confirmModal.onConfirm}
          onClose={() => setConfirmModal(null)}
        />
      )}
    </div>
  )
}
