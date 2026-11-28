'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useChatStore, generateMsgId } from '@/lib/stores/chat-store'
import { useLanguageStore } from '@/lib/stores/language-store'
import { useLanguage } from '@/lib/hooks/use-language'
import { toast } from 'sonner'
import { getIntlLocale } from '@/lib/i18n'
import { chatApi } from '@/lib/api/chat'
import { SseLineBuffer, parseChatStreamEvent } from '@/lib/chat/stream-parser'
import type { ChatImage, ChatMessageData, SearchMatch } from '@/components/bayan/types'
import type { ConversationData } from '@/lib/api/chat'

type ChatDoneEvent = { conversationId?: string; messageId?: string }

interface ChatStreamHandlers {
  onChunk: (text: string) => void
  onDone: (event: ChatDoneEvent) => void
  onUnparseable: () => void
  errorFallback: string
}

/**
 * Reads a chat SSE `Response`, dispatching normalized events to the handlers.
 * A backend `error` event throws (with the handler's fallback text) so the
 * caller's catch can map it to a user-facing message.
 */
async function pumpChatStream(response: Response, handlers: ChatStreamHandlers): Promise<void> {
  const reader = response.body?.getReader()
  if (!reader) throw new Error('No response body')

  const decoder = new TextDecoder()
  const lineBuffer = new SseLineBuffer()

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    const lines = lineBuffer.push(decoder.decode(value, { stream: true }))
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const event = parseChatStreamEvent(line.slice(6))

      switch (event.kind) {
        case 'skip':
          continue
        case 'unparseable':
          handlers.onUnparseable()
          continue
        case 'error':
          throw new Error(event.code || event.message || handlers.errorFallback)
        case 'conversation_done':
          handlers.onDone({ conversationId: event.conversationId, messageId: event.messageId })
          continue
        case 'chunk':
          if (event.text) handlers.onChunk(event.text)
          break
      }
    }
  }
}

/** Maps a thrown chat error to a localized message (null when aborted). */
function streamErrorMessage(err: unknown, t: (key: string) => string): string | null {
  const error = err as Error
  if (error?.name === 'AbortError') return null
  if (error?.message === 'RATE_LIMITED') return t('bayan.error_rate_limited')
  if (error?.message === 'SESSION_EXPIRED') return t('bayan.error_session_expired')
  return t('bayan.error_connection')
}

// L-10: cap how long a voice-recognition session may hang before rejecting, so
// callers never await a promise that can never settle.
const VOICE_INPUT_TIMEOUT_MS = 30_000

export function useAIChat() {
  const { t } = useLanguage()
  const abortRef = useRef<AbortController | null>(null)
  const messages = useChatStore((s) => s.messages)
  const conversations = useChatStore((s) => s.conversations)
  const activeConversationId = useChatStore((s) => s.activeConversationId)
  const isStreaming = useChatStore((s) => s.isStreaming)
  const isLoadingHistory = useChatStore((s) => s.isLoadingHistory)
  const isLoadingConversations = useChatStore((s) => s.isLoadingConversations)
  const error = useChatStore((s) => s.error)

  const [searchQuery, setSearchQuery] = useState('')
  const [activeSearchIndex, setActiveSearchIndex] = useState(0)

  // T3.6: AI context (persona) + attached book, sent with each message.
  const [systemContext, setSystemContext] = useState('')
  const [attachedBook, setAttachedBook] = useState<import('@/components/bayan/types').BookThumbnail | null>(null)

  const searchMatches = useMemo<SearchMatch[]>(() => {
    if (!searchQuery.trim()) return []
    const lower = searchQuery.toLowerCase()
    const matches: SearchMatch[] = []
    for (const msg of messages) {
      const content = msg.content.toLowerCase()
      let idx = 0
      let found = 0
      while ((idx = content.indexOf(lower, idx)) !== -1) {
        matches.push({ messageId: msg.id, index: found })
        idx += lower.length
        found++
      }
    }
    return matches
  }, [messages, searchQuery])

  const activeMatch = searchMatches[activeSearchIndex] || null

  const goToNextMatch = useCallback(() => {
    if (searchMatches.length === 0) return
    setActiveSearchIndex((prev) => (prev + 1) % searchMatches.length)
  }, [searchMatches.length])

  const goToPrevMatch = useCallback(() => {
    if (searchMatches.length === 0) return
    setActiveSearchIndex((prev) => (prev - 1 + searchMatches.length) % searchMatches.length)
  }, [searchMatches.length])

  const setSearch = useCallback((query: string) => {
    setSearchQuery(query)
    setActiveSearchIndex(0)
  }, [])

  // Load conversations on mount
  useEffect(() => {
    let cancelled = false

    async function load() {
      useChatStore.getState().setLoadingConversations(true)
      try {
        const convs = await chatApi.listConversations()
        if (!cancelled) {
          useChatStore.getState().setConversations(convs)
        }
      } catch {
        // silently fail — conversations are optional
      } finally {
        if (!cancelled) useChatStore.getState().setLoadingConversations(false)
      }
    }

    load()
    return () => { cancelled = true }
  }, [])

  // Track whether this is the initial mount
  const isInitialMount = useRef(true)

  // Load history on mount or when active conversation changes
  useEffect(() => {
    let cancelled = false

    async function load() {
      useChatStore.getState().setLoadingHistory(true)
      try {
        const history = await chatApi.getHistory(activeConversationId ?? undefined)
        if (!cancelled && history.length > 0) {
          useChatStore.getState().setMessages(
            history.map((m) => ({
              ...m,
              id: m.id || generateMsgId(),
              isLocal: m.id ? m.isLocal : true,
              createdAt: (m as unknown as Record<string, unknown>).created_at as string || m.createdAt,
            })),
          )
        } else if (!cancelled && !activeConversationId) {
          const local = chatApi.loadHistoryLocally()
          if (local.length > 0) useChatStore.getState().setMessages(local)
        }
      } catch {
        if (!cancelled && !activeConversationId) {
          const local = chatApi.loadHistoryLocally()
          if (local.length > 0) useChatStore.getState().setMessages(local)
        }
      } finally {
        if (!cancelled) useChatStore.getState().setLoadingHistory(false)
      }
    }

    // Only clear messages on conversation switch, not on initial mount
    if (!isInitialMount.current) {
      useChatStore.getState().setMessages([])
    }
    isInitialMount.current = false
    load()
    return () => { cancelled = true }
  }, [activeConversationId])

  // L-11: abort any in-flight stream when the hook unmounts so the reader loop
  // stops running and touching the store after teardown.
  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      abortRef.current = null
    }
  }, [])

  const sendMessage = useCallback(
    async (text: string, images?: ChatImage[], systemPrompt?: string, book?: import('@/components/bayan/types').BookThumbnail) => {
      const trimmed = text.trim()
      if (!trimmed || useChatStore.getState().isStreaming) return

      const now = new Date().toISOString()
      const userMsg: ChatMessageData = {
        id: generateMsgId(),
        role: 'user',
        content: trimmed,
        images: images && images.length > 0 ? images : undefined,
        books: book ? [book] : undefined,
        timestamp: now,
        isLocal: true,
      }
      const assistantMsg: ChatMessageData = {
        id: generateMsgId(),
        role: 'assistant',
        content: '',
        streaming: true,
        timestamp: new Date().toISOString(),
        isLocal: true,
      }

      useChatStore.getState().addMessage(userMsg)
      useChatStore.getState().addMessage(assistantMsg)
      useChatStore.getState().setStreaming(true)
      useChatStore.getState().setError(null)
      // Consume the attached book for this turn.
      if (attachedBook) setAttachedBook(null)

      chatApi.saveHistoryLocally([...useChatStore.getState().messages])

      const history = useChatStore
        .getState()
        .messages.slice(0, -2)
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

      abortRef.current = new AbortController()

      const currentConvId = useChatStore.getState().activeConversationId ?? undefined

      try {
        const response = await chatApi.sendMessageStream(
          trimmed,
          history,
          abortRef.current.signal,
          currentConvId,
          images,
          systemPrompt ?? (systemContext || undefined),
          book ?? attachedBook ?? undefined,
        )

        await pumpChatStream(response, {
          errorFallback: t('bayan.error_assistant'),
          onUnparseable: () => useChatStore.getState().setError(t('bayan.error_assistant_read')),
          onChunk: (text) => useChatStore.getState().appendToLastAssistant(text),
          onDone: (event) => {
            if (event.messageId) {
              const streamedId = useChatStore.getState().messages.slice(-1)[0]?.id
              if (streamedId) {
                useChatStore.getState().reconcileMessageId(streamedId, event.messageId)
              }
            }
            if (event.conversationId && !currentConvId) {
              useChatStore.getState().setActiveConversation(event.conversationId)
              const convs = useChatStore.getState().conversations
              if (!convs.find((c: ConversationData) => c.id === event.conversationId)) {
                useChatStore.getState().addConversation({
                  id: event.conversationId,
                  title: trimmed.slice(0, 50),
                  is_pinned: false,
                  is_archived: false,
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                })
              }
            }
          },
        })

        useChatStore.getState().flushPendingChunks()
        useChatStore.getState().updateLastAssistant(useChatStore.getState().messages.slice(-1)[0]?.content || '')
        chatApi.saveHistoryLocally(useChatStore.getState().messages)
      } catch (err: unknown) {
        const message = streamErrorMessage(err, t)
        if (message === null) return
        useChatStore.getState().setError(message)
        useChatStore.getState().removeLastAssistantIfEmpty()
      } finally {
        useChatStore.getState().setStreaming(false)
        abortRef.current = null
      }
    },
    [activeConversationId, t, systemContext, attachedBook],
  )

  const cancelStream = useCallback(() => {
    const last = useChatStore.getState().messages.slice(-1)[0]
    abortRef.current?.abort()
    useChatStore.getState().flushPendingChunks()
    if (last && last.role === 'assistant') {
      useChatStore.getState().updateLastAssistant(last.content)
    }
    useChatStore.getState().setStreaming(false)
  }, [])

  const clearError = useCallback(() => useChatStore.getState().setError(null), [])

  const retryLastMessage = useCallback(() => {
    const msgs = useChatStore.getState().messages
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') {
        sendMessage(msgs[i].content)
        return
      }
    }
  }, [sendMessage, activeConversationId])

  // T3.4/R17: prefer the dedicated POST /chat/regenerate endpoint when the
  // target user message is persisted server-side (its id is known to the
  // server). The backend deletes the stale assistant reply and streams a fresh
  // one, so the pair stays consistent on the next history load. Client-only
  // (never-persisted) pairs fall back to local delete + resend.
  const regenerateLastAssistant = useCallback(async () => {
    if (useChatStore.getState().isStreaming) return
    const msgs = useChatStore.getState().messages
    let userIndex = -1
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') {
        userIndex = i
        break
      }
    }
    if (userIndex === -1) return

    const userMsg = msgs[userIndex]

    if (!userMsg.isLocal && userMsg.id) {
      const trailing = msgs[userIndex + 1]
      if (trailing && trailing.role === 'assistant') {
        useChatStore.getState().removeMessage(trailing.id)
      }
      useChatStore.getState().addMessage({
        id: generateMsgId(),
        role: 'assistant',
        content: '',
        streaming: true,
        timestamp: new Date().toISOString(),
        isLocal: true,
      })
      useChatStore.getState().setStreaming(true)
      useChatStore.getState().setError(null)

      abortRef.current = new AbortController()
      try {
        const response = await chatApi.regenerateMessageStream(userMsg.id, abortRef.current.signal)
        await pumpChatStream(response, {
          errorFallback: t('bayan.error_assistant'),
          onUnparseable: () => useChatStore.getState().setError(t('bayan.error_assistant_read')),
          onChunk: (text) => useChatStore.getState().appendToLastAssistant(text),
          onDone: (event) => {
            const active = useChatStore.getState().activeConversationId
            if (event.conversationId && !active) {
              useChatStore.getState().setActiveConversation(event.conversationId)
            }
          },
        })
        useChatStore.getState().flushPendingChunks()
        useChatStore.getState().updateLastAssistant(useChatStore.getState().messages.slice(-1)[0]?.content || '')
        chatApi.saveHistoryLocally(useChatStore.getState().messages)
      } catch (err: unknown) {
        const message = streamErrorMessage(err, t)
        if (message === null) return
        useChatStore.getState().setError(message)
        useChatStore.getState().removeLastAssistantIfEmpty()
      } finally {
        useChatStore.getState().setStreaming(false)
        abortRef.current = null
      }
      return
    }

    // Client-only fallback: remove the local pair and resend the user turn.
    let lastUserContent = ''
    const removedServerIds: string[] = []
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'assistant') {
        if (!msgs[i].isLocal) removedServerIds.push(msgs[i].id)
        useChatStore.getState().removeMessage(msgs[i].id)
      } else if (msgs[i].role === 'user') {
        lastUserContent = msgs[i].content
        if (!msgs[i].isLocal) removedServerIds.push(msgs[i].id)
        useChatStore.getState().removeMessage(msgs[i].id)
        break
      }
    }
    // Best-effort server reconciliation so the deleted pair does not
    // resurrect on the next history load. Failures never block regeneration.
    for (const id of removedServerIds) {
      chatApi.deleteMessage(id).catch(() => {})
    }
    if (lastUserContent) {
      sendMessage(lastUserContent)
    }
  }, [sendMessage, t])

  const clearMessages = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    useChatStore.getState().clearMessages()
    chatApi.clearHistoryLocally()
    chatApi.clearHistory(useChatStore.getState().activeConversationId ?? undefined).catch(() => {})
  }, [])

  // T3.5: delete a single message. Server sync failure surfaces via the store
  // error (ErrorBanner) instead of being swallowed.
  const handleDeleteMessage = useCallback(async (id: string) => {
    useChatStore.getState().removeMessage(id)
    try {
      await chatApi.deleteMessage(id)
    } catch {
      useChatStore.getState().setError('Failed to delete message')
    }
  }, [])

  // T3.5/2.4: edit a user message — sync the server PATCH first (failures
  // surface), then remove it and everything after and resend with the
  // corrected text (regenerates the assistant response).
  const handleEditMessage = useCallback(
    async (id: string, newText: string) => {
      const trimmed = newText.trim()
      if (!trimmed) return
      const msgs = useChatStore.getState().messages
      const idx = msgs.findIndex((m) => m.id === id)
      if (idx === -1) return
      try {
        await chatApi.editMessage(id, trimmed)
      } catch {
        useChatStore.getState().setError('Failed to edit message')
      }
      for (let i = msgs.length - 1; i >= idx; i--) {
        useChatStore.getState().removeMessage(msgs[i].id)
      }
      sendMessage(trimmed)
    },
    [sendMessage],
  )

  const handleCreateConversation = useCallback(async () => {
    try {
      const conv = await chatApi.createConversation()
      useChatStore.getState().addConversation({
        id: conv.id,
        title: conv.title,
        is_pinned: false,
        is_archived: false,
        created_at: conv.created_at,
        updated_at: conv.created_at,
      })
      useChatStore.getState().setActiveConversation(conv.id)
    } catch {
      // D3: this failure was silent — the FAB did nothing and the user had no
      // way to tell a network error from a no-op. Report it.
      toast.error(t('bayan.conversation_create_failed'))
    }
  }, [t])

  const handleSelectConversation = useCallback((id: string) => {
    useChatStore.getState().setActiveConversation(id)
  }, [])

  const handleRenameConversation = useCallback(async (id: string, title: string) => {
    try {
      await chatApi.renameConversation(id, title)
      useChatStore.getState().updateConversation(id, { title })
      toast.success(t('bayan.conversation_renamed'))
    } catch {
      // D3: silent failure. The store keeps the old title, so without this the
      // rename simply appeared not to work.
      toast.error(t('bayan.conversation_rename_failed'))
    }
  }, [t])

  const handleTogglePin = useCallback(async (id: string) => {
    try {
      const result = await chatApi.togglePinConversation(id)
      useChatStore.getState().updateConversation(id, { is_pinned: result.is_pinned })
      toast.success(result.is_pinned ? t('bayan.conversation_pinned') : t('bayan.conversation_unpinned'))
    } catch {
      // D3: silent failure.
      toast.error(t('bayan.conversation_pin_failed'))
    }
  }, [t])

  const handleToggleArchive = useCallback(async (id: string) => {
    try {
      const result = await chatApi.toggleArchiveConversation(id)
      useChatStore.getState().updateConversation(id, { is_archived: result.is_archived })
      toast.success(result.is_archived ? t('bayan.conversation_archived') : t('bayan.conversation_unarchived'))
    } catch {
      // D3: silent failure.
      toast.error(t('bayan.conversation_archive_failed'))
    }
  }, [t])

  const handleDeleteConversation = useCallback(async (id: string) => {
    try {
      await chatApi.deleteConversation(id)
      const wasActive = useChatStore.getState().activeConversationId === id
      useChatStore.getState().removeConversation(id)
      // T3.4: only wipe the visible transcript when the deleted conversation
      // is the one on screen; other conversations must keep their messages.
      if (wasActive) {
        useChatStore.getState().clearMessages()
      }
      toast.success(t('bayan.conversation_deleted'))
    } catch {
      // D3: silent failure. The row stays in the list, so the delete looked
      // like it had worked until the next reload resurrected it.
      toast.error(t('bayan.conversation_delete_failed'))
    }
  }, [t])

  const recognitionRef = useRef<{ abort: () => void } | null>(null)
  const [voiceSupported, setVoiceSupported] = useState(true)

  useEffect(() => {
    const SpeechRecognition =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    setVoiceSupported(!!SpeechRecognition)
  }, [])

  const getVoiceLang = (): string => {
    const { language } = useLanguageStore.getState()
    return getIntlLocale(language)
  }

  const startVoiceInput = useCallback((): Promise<string> => {
    return new Promise((resolve, reject) => {
      const SpeechRecognition =
        (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition

      if (!SpeechRecognition) {
        resolve('')
        return
      }

      const recognition = new (SpeechRecognition as new () => { lang: string; continuous: boolean; interimResults: boolean; start: () => void; abort: () => void; onresult: ((event: { results: { transcript: string }[][] }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null })()
      recognition.lang = getVoiceLang()
      recognition.continuous = false
      recognition.interimResults = false
      recognitionRef.current = recognition

      // L-10: settle exactly once, and never leave the promise pending if the
      // engine errors, ends without a result, or hangs past the timeout.
      let settled = false
      const settle = (fn: () => void) => {
        if (settled) return
        settled = true
        clearTimeout(timeoutId)
        recognitionRef.current = null
        fn()
      }
      const timeoutId = setTimeout(() => {
        settle(() => {
          try {
            recognition.abort()
          } catch {
            // ignore abort races
          }
          reject(new Error('VOICE_INPUT_TIMEOUT'))
        })
      }, VOICE_INPUT_TIMEOUT_MS)

      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript || ''
        settle(() => resolve(transcript))
      }

      recognition.onerror = () => {
        settle(() => reject(new Error('VOICE_INPUT_FAILED')))
      }

      recognition.onend = () => {
        settle(() => reject(new Error('VOICE_INPUT_FAILED')))
      }

      recognition.start()
    })
  }, [])

  const stopVoiceInput = useCallback(() => {
    recognitionRef.current?.abort()
    recognitionRef.current = null
  }, [])

  return {
    messages,
    conversations,
    activeConversationId,
    isStreaming,
    isLoadingHistory,
    isLoadingConversations,
    error,
    searchQuery,
    searchMatches,
    activeMatch,
    activeSearchIndex,
    setSearch,
    goToNextMatch,
    goToPrevMatch,
    sendMessage,
    cancelStream,
    clearMessages,
    clearError,
    retryLastMessage,
    regenerateLastAssistant,
    startVoiceInput,
    stopVoiceInput,
    voiceSupported,
    deleteMessage: handleDeleteMessage,
    editMessage: handleEditMessage,
    systemContext,
    setSystemContext,
    attachedBook,
    setAttachedBook,
    createConversation: handleCreateConversation,
    selectConversation: handleSelectConversation,
    renameConversation: handleRenameConversation,
    togglePinConversation: handleTogglePin,
    toggleArchiveConversation: handleToggleArchive,
    deleteConversation: handleDeleteConversation,
  }
}
