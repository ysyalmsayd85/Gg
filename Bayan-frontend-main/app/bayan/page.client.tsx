"use client"


import { useState, useCallback, useEffect, useRef } from "react"
import { BayanPremiumScreen } from "@/components/bayan/premium/bayan-premium-screen"
import { useAIChat } from "@/lib/hooks/use-ai-chat"
import { useAuthStore } from "@/lib/stores/auth-store"
import { useUiStore } from "@/lib/stores/ui-store"
import { useRouter } from "next/navigation"
import { isFeatureEnabled } from '@/lib/feature-flags'
import { useLanguage } from "@/lib/hooks/use-language"

const DRAFT_KEY = 'bayan_chat_draft'

function BayanChat() {
  const {
    messages,
    conversations,
    activeConversationId,
    isStreaming,
    isLoadingHistory,
    isLoadingConversations,
    sendMessage,
    cancelStream,
    clearMessages,
    clearError,
    retryLastMessage,
    regenerateLastAssistant,
    startVoiceInput,
    stopVoiceInput,
    voiceSupported,
    error,
    searchQuery,
    searchMatches,
    activeMatch,
    activeSearchIndex,
    setSearch,
    goToNextMatch,
    goToPrevMatch,
    createConversation,
    selectConversation,
    renameConversation,
    togglePinConversation,
    toggleArchiveConversation,
    deleteConversation,
    deleteMessage,
    editMessage,
    systemContext,
    setSystemContext,
    attachedBook,
    setAttachedBook,
  } = useAIChat()

  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const router = useRouter()
  const setActiveSection = useUiStore((s) => s.setActiveSection)

  useEffect(() => {
    setActiveSection('bayan')
  }, [setActiveSection])

  const [inputValue, setInputValue] = useState("")
  const [isRecording, setIsRecording] = useState(false)
  const [online, setOnline] = useState(true)
  const inputRef = useRef(inputValue)
  inputRef.current = inputValue

  useEffect(() => {
    setOnline(navigator.onLine)
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  useEffect(() => {
    const draft = sessionStorage.getItem(DRAFT_KEY)
    if (draft) setInputValue(draft)
  }, [])

  useEffect(() => {
    sessionStorage.setItem(DRAFT_KEY, inputValue)
  }, [inputValue])

  const handleSend = useCallback((images?: import("@/components/bayan/types").ChatImage[]) => {
    if (!inputValue.trim() && (!images || images.length === 0)) return
    if (isStreaming || !online) return
    if (inputValue.length > 2000) return
    sendMessage(inputValue, images)
    setInputValue("")
    sessionStorage.removeItem(DRAFT_KEY)
  }, [inputValue, isStreaming, online, sendMessage])

  const handleSendText = useCallback((text: string) => {
    if (!text.trim() || isStreaming || !online) return
    sendMessage(text)
  }, [isStreaming, online, sendMessage])

  const handleSelectPrompt = useCallback((prompt: string) => {
    sendMessage(prompt)
  }, [sendMessage])

  const handleToggleRecording = useCallback(async () => {
    if (isRecording) {
      stopVoiceInput()
      setIsRecording(false)
      return
    }
    setIsRecording(true)
    try {
      const text = await startVoiceInput()
      if (text) setInputValue((prev) => prev + text)
    } catch {
      // voice input not supported
    } finally {
      setIsRecording(false)
    }
  }, [isRecording, startVoiceInput, stopVoiceInput])

  const handleNewChat = useCallback(() => {
    createConversation()
  }, [createConversation])

  const handleLogout = useCallback(async () => {
    await logout()
    router.push("/auth")
  }, [logout, router])

  const handleSettings = useCallback(() => {
    router.push("/profile?screen=settings")
  }, [router])

  return (
    <main>
      <BayanPremiumScreen
        messages={messages}
        conversations={conversations}
        activeConversationId={activeConversationId}
        inputValue={inputValue}
        onInputChange={setInputValue}
        onSend={handleSend}
        isRecording={isRecording}
        onToggleRecording={handleToggleRecording}
        onSelectPrompt={handleSelectPrompt}
        online={online}
        onCancelStream={cancelStream}
        onNewChat={handleNewChat}
        onRegenerate={regenerateLastAssistant}
        isStreaming={isStreaming}
        isLoadingHistory={isLoadingHistory}
        isLoadingConversations={isLoadingConversations}
        userName={user?.display_name}
        userEmail={user?.email}
        onSelectConversation={selectConversation}
        onRenameConversation={renameConversation}
        onTogglePin={togglePinConversation}
        onToggleArchive={toggleArchiveConversation}
        onDeleteConversation={deleteConversation}
        onClearHistory={clearMessages}
        error={error}
        onClearError={clearError}
        onRetry={retryLastMessage}
        voiceSupported={voiceSupported}
        onStartVoiceInput={startVoiceInput}
        onStopVoiceInput={stopVoiceInput}
        onEditMessage={editMessage}
        onDeleteMessage={deleteMessage}
        systemContext={systemContext}
        onSystemContextChange={setSystemContext}
        attachedBook={attachedBook}
        onAttachBook={setAttachedBook}
        onClearBook={() => setAttachedBook(null)}
        searchQuery={searchQuery}
        searchMatches={searchMatches}
        activeMatch={activeMatch}
        activeSearchIndex={activeSearchIndex}
        onSetSearch={setSearch}
        onGoToNextMatch={goToNextMatch}
        onGoToPrevMatch={goToPrevMatch}
        onSendMessage={handleSendText}
        onLogout={handleLogout}
        onSettings={handleSettings}
      />
    </main>
  )
}

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  )
}

export default function Page() {
  const router = useRouter()
  const { t } = useLanguage()
  const { isAuthenticated, isInitialized } = useAuthStore()

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace('/auth')
    }
  }, [isInitialized, isAuthenticated, router])

  if (!isInitialized || !isAuthenticated) {
    return <Spinner />
  }

  if (!isFeatureEnabled('CHAT')) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-muted-foreground">{t('common.feature_disabled')}</p>
      </main>
    )
  }

  return <BayanChat />
}
