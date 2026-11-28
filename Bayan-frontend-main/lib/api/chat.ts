'use client'

import apiClient, { fetchWithAuth } from './client'
import { API_BASE_URL } from './constants'
import { ApiError, ErrorCode } from '@/lib/types/api'
import type { ChatImage, ChatMessageData, MessageReaction } from '@/components/bayan/types'

export type ReactionType = MessageReaction | 'bookmark'

export type MessageReactionResponse = {
  message_id: string
  reaction: MessageReaction | null
  bookmarked: boolean
}

export type ChatSendRequest = {
  message: string
  conversation_id?: string
  history?: { role: 'user' | 'assistant'; content: string }[]
  images?: { id: string; url: string; width: number; height: number; alt?: string }[]
  /** Optional AI persona / system instructions (T3.6). */
  system_prompt?: string
  /** Optional book attached as context (T3.6). */
  book?: { id: string; title: string; author: string; cover?: string }
}

export type EditMessageResponse = {
  id: string
  content: string
  updated_at: string
}

export type ChatHistoryResponse = {
  messages: ChatMessageData[]
  total: number
}

export type ConversationData = {
  id: string
  title: string
  is_pinned: boolean
  is_archived: boolean
  created_at: string
  updated_at: string
}

export type CreateConversationResponse = {
  id: string
  title: string
  created_at: string
}

export type ListConversationsResponse = {
  conversations: ConversationData[]
}

export type RenameConversationResponse = {
  id: string
  title: string
  updated_at: string
}

export type ToggleActionResponse = {
  id: string
  is_pinned?: boolean
  is_archived?: boolean
  updated_at: string
}

export type DeleteResponse = {
  deleted_count: number
}

export type ImageUploadResponse = {
  id: string
  url: string
  width: number
  height: number
  alt?: string
}

const CHAT_LOCAL_KEY = 'bayan_chat_history'

async function uploadImage(file: File): Promise<ImageUploadResponse> {
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetchWithAuth(`${API_BASE_URL}/chat/images/upload`, {
    method: 'POST',
    body: formData,
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new ApiError(ErrorCode.INTERNAL, response.status, errorText || `Image upload failed: ${response.status}`)
  }

  return response.json()
}

async function sendMessageStream(
  text: string,
  history: { role: 'user' | 'assistant'; content: string }[],
  signal?: AbortSignal,
  conversation_id?: string,
  images?: ChatImage[],
  system_prompt?: string,
  book?: { id: string; title: string; author: string; cover?: string },
): Promise<Response> {
  const body: ChatSendRequest = { message: text, history }
  if (conversation_id) body.conversation_id = conversation_id
  if (images && images.length > 0) {
    body.images = images.map((img) => ({ id: img.id, url: img.url, width: img.width, height: img.height, alt: img.alt }))
  }
  if (system_prompt && system_prompt.trim()) {
    body.system_prompt = system_prompt.trim()
  }
  if (book) {
    body.book = book
  }

  const response = await fetchWithAuth(`${API_BASE_URL}/chat/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })

  if (response.status === 429) {
    throw new ApiError(ErrorCode.RATE_LIMITED, 429, 'Rate limited')
  }

  if (!response.ok) {
    const errorText = await response.text()
    throw new ApiError(ErrorCode.INTERNAL, response.status, errorText || `API error ${response.status}`)
  }

  return response
}

// [BE] F6.2 regenerate: streams a fresh assistant reply for a persisted user
// message. The backend deletes the stale assistant reply before streaming.
async function regenerateMessageStream(message_id: string, signal?: AbortSignal): Promise<Response> {
  const response = await fetchWithAuth(`${API_BASE_URL}/chat/regenerate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message_id }),
    signal,
  })

  if (response.status === 429) {
    throw new ApiError(ErrorCode.RATE_LIMITED, 429, 'Rate limited')
  }

  if (!response.ok) {
    const errorText = await response.text()
    throw new ApiError(ErrorCode.INTERNAL, response.status, errorText || `API error ${response.status}`)
  }

  return response
}

async function getHistoryFromApi(conversation_id?: string): Promise<ChatMessageData[]> {
  const response = conversation_id
    ? await apiClient.get<ChatHistoryResponse>('/chat/history', { params: { conversation_id } })
    : await apiClient.get<ChatHistoryResponse>('/chat/history')
  return response.data.messages
}

async function clearHistoryOnApi(conversation_id?: string): Promise<void> {
  if (conversation_id) {
    await apiClient.delete('/chat/history', { params: { conversation_id } })
  } else {
    await apiClient.delete('/chat/history')
  }
}

export function saveHistoryLocally(messages: ChatMessageData[]): void {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(CHAT_LOCAL_KEY, JSON.stringify(messages.slice(-50)))
  } catch {
    // quota exceeded
  }
}

export function loadHistoryLocally(): ChatMessageData[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = sessionStorage.getItem(CHAT_LOCAL_KEY)
    return raw ? (JSON.parse(raw) as ChatMessageData[]) : []
  } catch {
    return []
  }
}

export function clearHistoryLocally(): void {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.removeItem(CHAT_LOCAL_KEY)
  } catch {
    // storage unavailable
  }
}

async function listConversations(): Promise<ConversationData[]> {
  const response = await apiClient.get<ListConversationsResponse>('/chat/conversations')
  return response.data.conversations
}

async function createConversation(title?: string): Promise<CreateConversationResponse> {
  const response = await apiClient.post<CreateConversationResponse>(
    '/chat/conversations',
    { title: title || 'New conversation' },
  )
  return response.data
}

async function renameConversation(conversation_id: string, title: string): Promise<RenameConversationResponse> {
  const response = await apiClient.patch<RenameConversationResponse>(
    `/chat/conversations/${conversation_id}/rename`,
    { title },
  )
  return response.data
}

async function togglePinConversation(conversation_id: string): Promise<ToggleActionResponse> {
  const response = await apiClient.post<ToggleActionResponse>(
    `/chat/conversations/${conversation_id}/pin`,
  )
  return response.data
}

async function toggleArchiveConversation(conversation_id: string): Promise<ToggleActionResponse> {
  const response = await apiClient.post<ToggleActionResponse>(
    `/chat/conversations/${conversation_id}/archive`,
  )
  return response.data
}

async function deleteConversation(conversation_id: string): Promise<DeleteResponse> {
  const response = await apiClient.delete<DeleteResponse>(
    `/chat/conversations/${conversation_id}`,
  )
  return response.data
}

// [BE] Message-scoped delete: contract pending backend confirmation; used
// best-effort so regenerated pairs do not resurrect from server history.
async function deleteMessage(message_id: string): Promise<DeleteResponse> {
  const response = await apiClient.delete<DeleteResponse>(
    `/chat/messages/${message_id}`,
  )
  return response.data
}

// [BE] Message-scoped edit (T3.5): edits a user message. The hook resends the
// conversation from the edited point; this best-effort call keeps server
// history consistent when the backend supports it.
async function editMessage(message_id: string, content: string): Promise<EditMessageResponse> {
  const response = await apiClient.patch<EditMessageResponse>(
    `/chat/messages/${message_id}`,
    { content },
  )
  return response.data
}

async function reactToMessage(message_id: string, type: ReactionType): Promise<MessageReactionResponse> {
  const response = await apiClient.post<MessageReactionResponse>(
    `/chat/messages/${message_id}/react`,
    { type },
  )
  return response.data
}

async function removeMessageReaction(message_id: string, type: ReactionType): Promise<MessageReactionResponse> {
  const response = await apiClient.delete<MessageReactionResponse>(
    `/chat/messages/${message_id}/react`,
    { params: { type } },
  )
  return response.data
}

export const chatApi = {
  uploadImage,
  sendMessageStream,
  regenerateMessageStream,
  getHistory: getHistoryFromApi,
  clearHistory: clearHistoryOnApi,
  saveHistoryLocally,
  loadHistoryLocally,
  clearHistoryLocally,
  listConversations,
  createConversation,
  renameConversation,
  togglePinConversation,
  toggleArchiveConversation,
  deleteConversation,
  deleteMessage,
  editMessage,
  reactToMessage,
  removeMessageReaction,
}
