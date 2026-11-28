'use client'

import { create } from 'zustand'
import type { ChatMessageData } from '@/components/bayan/types'
import type { ConversationData } from '@/lib/api/chat'

export interface ChatStore {
  messages: ChatMessageData[]
  conversations: ConversationData[]
  activeConversationId: string | null
  isStreaming: boolean
  isLoadingHistory: boolean
  isLoadingConversations: boolean
  error: string | null
  lastAssistantId: string | null
  lastAssistantIndex: number
  /** Buffered streaming chunks awaiting the next animation-frame flush. */
  pendingChunks: string
  /** Whether a flush has already been scheduled on the current animation frame. */
  rafScheduled: boolean
  setMessages: (messages: ChatMessageData[]) => void
  addMessage: (message: ChatMessageData) => void
  updateLastAssistant: (content: string) => void
  appendToLastAssistant: (chunk: string) => void
  flushPendingChunks: () => void
  setStreaming: (streaming: boolean) => void
  setLoadingHistory: (loading: boolean) => void
  setLoadingConversations: (loading: boolean) => void
  setError: (error: string | null) => void
  removeMessage: (id: string) => void
  reconcileMessageId: (localId: string, serverId: string) => void
  clearMessages: () => void
  removeLastAssistantIfEmpty: () => void
  setConversations: (conversations: ConversationData[]) => void
  addConversation: (conversation: ConversationData) => void
  updateConversation: (id: string, updates: Partial<ConversationData>) => void
  removeConversation: (id: string) => void
  setActiveConversation: (id: string | null) => void
}

let msgCounter = 0

export function generateMsgId(): string {
  msgCounter += 1
  return `msg-${Date.now()}-${msgCounter}-${Math.random().toString(36).slice(2, 8)}`
}

function findLastAssistant(messages: ChatMessageData[]): { id: string | null; index: number } {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'assistant') return { id: messages[i].id, index: i }
  }
  return { id: null, index: -1 }
}

export const useChatStore = create<ChatStore>((set) => ({
  messages: [],
  conversations: [],
  activeConversationId: null,
  isStreaming: false,
  isLoadingHistory: false,
  isLoadingConversations: false,
  error: null,
  lastAssistantId: null,
  lastAssistantIndex: -1,
  pendingChunks: '',
  rafScheduled: false,

  setMessages: (messages) =>
    set(() => {
      const last = findLastAssistant(messages)
      // A replaced transcript (history load / conversation switch) must never
      // inherit buffered chunks from the previous conversation.
      return { messages, lastAssistantId: last.id, lastAssistantIndex: last.index, pendingChunks: '', rafScheduled: false }
    }),

  addMessage: (message) =>
    set((state) => {
      const normalized = { ...message, timestamp: message.timestamp || new Date().toISOString() }
      if (normalized.role === 'assistant') {
        return {
          messages: [...state.messages, normalized],
          lastAssistantId: normalized.id,
          lastAssistantIndex: state.messages.length,
        }
      }
      return { messages: [...state.messages, normalized] }
    }),

  updateLastAssistant: (content) =>
    set((state) => {
      let idx = state.lastAssistantIndex
      const tracked = state.messages[idx]
      if (!tracked || tracked.id !== state.lastAssistantId || tracked.role !== 'assistant') {
        idx = findLastAssistant(state.messages).index
        if (idx < 0) return state
      }
      const msgs = state.messages.slice()
      msgs[idx] = { ...msgs[idx], content, streaming: false }
      return { messages: msgs, lastAssistantId: msgs[idx].id, lastAssistantIndex: idx }
    }),

  appendToLastAssistant: (chunk) => {
    // Buffer into the store-backed pending state (no module-level `let`), so
    // the flush is React-reactivity-safe and can never leak across HMR or a
    // conversation switch.
    set((state) => ({ pendingChunks: state.pendingChunks + chunk }))
    const { rafScheduled, isStreaming } = useChatStore.getState()
    // Only set up the animation-frame batching path in a real browser; in
    // jsdom/SSR callers flush synchronously via `flushPendingChunks`.
    if (typeof requestAnimationFrame === 'undefined' || isStreaming === false) return
    if (rafScheduled) return
    set({ rafScheduled: true })
    requestAnimationFrame(() => {
      set({ rafScheduled: false })
      useChatStore.getState().flushPendingChunks()
    })
  },

  flushPendingChunks: () =>
    set((state) => {
      const pending = state.pendingChunks
      if (!pending) return { ...state, pendingChunks: '', rafScheduled: false }
      if (!state.isStreaming) return { ...state, pendingChunks: '', rafScheduled: false }
      let idx = state.lastAssistantIndex
      const tracked = state.messages[idx]
      if (!tracked || tracked.id !== state.lastAssistantId || tracked.role !== 'assistant') {
        idx = findLastAssistant(state.messages).index
        if (idx < 0) return { ...state, pendingChunks: '', rafScheduled: false }
      }
      const msgs = state.messages.slice()
      msgs[idx] = { ...msgs[idx], content: msgs[idx].content + pending }
      return {
        messages: msgs,
        pendingChunks: '',
        rafScheduled: false,
        lastAssistantId: msgs[idx].id,
        lastAssistantIndex: idx,
      }
    }),

  setStreaming: (streaming) => set({ isStreaming: streaming }),

  setLoadingHistory: (loading) => set({ isLoadingHistory: loading }),

  setLoadingConversations: (loading) => set({ isLoadingConversations: loading }),

  setError: (error) => set({ error }),

  removeLastAssistantIfEmpty: () =>
    set((state) => {
      const last = state.messages[state.messages.length - 1]
      if (last && last.role === 'assistant' && !last.content.trim()) {
        return { messages: state.messages.slice(0, -1) }
      }
      return state
    }),

  clearMessages: () =>
    set({ messages: [], error: null, lastAssistantId: null, lastAssistantIndex: -1, pendingChunks: '', rafScheduled: false }),

  removeMessage: (id) =>
    set((state) => {
      const removedIdx = state.messages.findIndex((m) => m.id === id)
      if (removedIdx === -1) return state
      const messages = state.messages.filter((m) => m.id !== id)
      if (id === state.lastAssistantId) {
        const last = findLastAssistant(messages)
        return { messages, lastAssistantId: last.id, lastAssistantIndex: last.index }
      }
      return {
        messages,
        lastAssistantIndex: removedIdx < state.lastAssistantIndex ? state.lastAssistantIndex - 1 : state.lastAssistantIndex,
      }
    }),

  reconcileMessageId: (localId, serverId) =>
    set((state) => {
      if (!serverId || serverId === localId) return state
      const idx = state.messages.findIndex((m) => m.id === localId)
      if (idx === -1) return state
      const msgs = state.messages.slice()
      msgs[idx] = { ...msgs[idx], id: serverId, isLocal: false }
      return {
        messages: msgs,
        lastAssistantId: state.lastAssistantId === localId ? serverId : state.lastAssistantId,
      }
    }),

  setConversations: (conversations) => set({ conversations }),

  addConversation: (conversation) =>
    set((state) => ({
      conversations: [conversation, ...state.conversations],
    })),

  updateConversation: (id, updates) =>
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c.id === id ? { ...c, ...updates } : c,
      ),
    })),

  removeConversation: (id) =>
    set((state) => ({
      conversations: state.conversations.filter((c) => c.id !== id),
      activeConversationId: state.activeConversationId === id ? null : state.activeConversationId,
    })),

  setActiveConversation: (id) => set({ activeConversationId: id }),
}))
