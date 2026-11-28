import { describe, it, expect, vi, beforeEach } from 'vitest'
import { chatApi, loadHistoryLocally, saveHistoryLocally, clearHistoryLocally } from '@/lib/api/chat'
import apiClient, { fetchWithAuth } from '@/lib/api/client'

vi.mock('@/lib/api/client', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  refreshTokens: vi.fn(),
  getAccessToken: vi.fn().mockReturnValue(null),
  fetchWithAuth: vi.fn(),
}))

const sessionStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: vi.fn((k: string) => store[k] ?? null),
    setItem: vi.fn((k: string, v: string) => { store[k] = v }),
    removeItem: vi.fn((k: string) => { delete store[k] }),
    clear: vi.fn(() => { store = {} }),
    get length() { return Object.keys(store).length },
    key: vi.fn((i: number) => Object.keys(store)[i] ?? null),
  }
})()

Object.defineProperty(globalThis, 'sessionStorage', { value: sessionStorageMock })

describe('chatApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorageMock.clear()
  })
  it('getHistory returns messages array', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { messages: [{ role: 'user', content: 'Hi', id: 'm1', streaming: false, created_at: '' }], total: 1 } })

    const result = await chatApi.getHistory()
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/chat/history')
    expect(result).toHaveLength(1)
    expect(result[0].content).toBe('Hi')
  })

  it('clearHistory calls DELETE', async () => {
    await chatApi.clearHistory()
    expect(vi.mocked(apiClient.delete)).toHaveBeenCalledWith('/chat/history')
  })

  it('saveHistoryLocally stores up to 50 messages', () => {
    const msgs = Array.from({ length: 60 }, (_, i) => ({ role: 'user' as const, content: String(i), id: `m${i}`, streaming: false, created_at: '' }))
    saveHistoryLocally(msgs)
    const stored = JSON.parse(sessionStorageMock.setItem.mock.calls[0][1])
    expect(stored).toHaveLength(50)
  })

  it('loadHistoryLocally returns stored messages', () => {
    const msgs = [{ role: 'user' as const, content: 'Hello', id: 'm1', streaming: false, created_at: '' }]
    sessionStorageMock.setItem('bayan_chat_history', JSON.stringify(msgs))
    const result = loadHistoryLocally()
    expect(result).toHaveLength(1)
    expect(result[0].content).toBe('Hello')
  })

  it('loadHistoryLocally returns empty array when no data', () => {
    const result = loadHistoryLocally()
    expect(result).toEqual([])
  })

  it('clearHistoryLocally removes stored messages', () => {
    sessionStorageMock.setItem('bayan_chat_history', JSON.stringify([{ role: 'user', content: 'Hi', id: 'm1', streaming: false, created_at: '' }]))
    clearHistoryLocally()
    expect(sessionStorageMock.removeItem).toHaveBeenCalledWith('bayan_chat_history')
  })

  it('loadHistoryLocally returns empty on corrupt JSON', () => {
    sessionStorageMock.setItem('bayan_chat_history', '{corrupt}')
    const result = loadHistoryLocally()
    expect(result).toEqual([])
  })

  it('sendMessageStream makes POST request', async () => {
    vi.mocked(fetchWithAuth).mockResolvedValue({
      ok: true,
      body: null,
    } as Response)

    const result = await chatApi.sendMessageStream('hi', [])

    expect(fetchWithAuth).toHaveBeenCalled()
    expect(result.ok).toBe(true)
  })

  it('sendMessageStream throws on error response', async () => {
    vi.mocked(fetchWithAuth).mockResolvedValue({
      ok: false,
      status: 500,
      text: () => Promise.resolve('Server error'),
    } as Response)

    await expect(chatApi.sendMessageStream('hi', [])).rejects.toThrow('Server error')
  })

  it('regenerateMessageStream posts message_id to /chat/regenerate (R17)', async () => {
    vi.mocked(fetchWithAuth).mockResolvedValue({
      ok: true,
      status: 200,
      body: null,
    } as Response)

    const result = await chatApi.regenerateMessageStream('srv-u2')

    expect(fetchWithAuth).toHaveBeenCalledWith(
      expect.stringContaining('/chat/regenerate'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ message_id: 'srv-u2' }),
      }),
    )
    expect(result.ok).toBe(true)
  })

  it('regenerateMessageStream throws on error response', async () => {
    vi.mocked(fetchWithAuth).mockResolvedValue({
      ok: false,
      status: 500,
      text: () => Promise.resolve('Server error'),
    } as Response)

    await expect(chatApi.regenerateMessageStream('srv-u2')).rejects.toThrow('Server error')
  })

  it('regenerateMessageStream maps 429 to RATE_LIMITED', async () => {
    vi.mocked(fetchWithAuth).mockResolvedValue({
      ok: false,
      status: 429,
      text: () => Promise.resolve(''),
    } as Response)

    await expect(chatApi.regenerateMessageStream('srv-u2')).rejects.toThrow('Rate limited')
  })

  it('listConversations returns conversations', async () => {
    const convs = [{ id: 'c1', title: 'Chat 1', is_pinned: false, is_archived: false, created_at: '', updated_at: '' }]
    vi.mocked(apiClient.get).mockResolvedValue({ data: { conversations: convs } })

    const result = await chatApi.listConversations()
    expect(vi.mocked(apiClient.get)).toHaveBeenCalledWith('/chat/conversations')
    expect(result).toEqual(convs)
  })

  it('listConversations returns empty when no conversations', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { conversations: [] } })

    const result = await chatApi.listConversations()
    expect(result).toEqual([])
  })

  it('createConversation sends POST with default title', async () => {
    const resp = { id: 'c-new', title: 'New conversation', created_at: new Date().toISOString() }
    vi.mocked(apiClient.post).mockResolvedValue({ data: resp })

    const result = await chatApi.createConversation()
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/chat/conversations', { title: 'New conversation' })
    expect(result).toEqual(resp)
  })

  it('createConversation sends POST with custom title', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 'c2', title: 'Custom', created_at: '' } })

    const result = await chatApi.createConversation('Custom')
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/chat/conversations', { title: 'Custom' })
    expect(result.title).toBe('Custom')
  })

  it('renameConversation sends PATCH', async () => {
    const resp = { id: 'c1', title: 'Renamed', updated_at: '' }
    vi.mocked(apiClient.patch).mockResolvedValue({ data: resp })

    const result = await chatApi.renameConversation('c1', 'Renamed')
    expect(vi.mocked(apiClient.patch)).toHaveBeenCalledWith('/chat/conversations/c1/rename', { title: 'Renamed' })
    expect(result).toEqual(resp)
  })

  it('togglePinConversation sends POST', async () => {
    const resp = { id: 'c1', is_pinned: true, updated_at: '' }
    vi.mocked(apiClient.post).mockResolvedValue({ data: resp })

    const result = await chatApi.togglePinConversation('c1')
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/chat/conversations/c1/pin')
    expect(result.is_pinned).toBe(true)
  })

  it('toggleArchiveConversation sends POST', async () => {
    const resp = { id: 'c1', is_archived: true, updated_at: '' }
    vi.mocked(apiClient.post).mockResolvedValue({ data: resp })

    const result = await chatApi.toggleArchiveConversation('c1')
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/chat/conversations/c1/archive')
    expect(result.is_archived).toBe(true)
  })

  it('deleteConversation sends DELETE', async () => {
    const resp = { deleted_count: 1 }
    vi.mocked(apiClient.delete).mockResolvedValue({ data: resp })

    const result = await chatApi.deleteConversation('c1')
    expect(vi.mocked(apiClient.delete)).toHaveBeenCalledWith('/chat/conversations/c1')
    expect(result.deleted_count).toBe(1)
  })

  it('deleteMessage sends message-scoped DELETE (T3.4)', async () => {
    const resp = { deleted_count: 1 }
    vi.mocked(apiClient.delete).mockResolvedValue({ data: resp })

    const result = await chatApi.deleteMessage('srv-42')
    expect(vi.mocked(apiClient.delete)).toHaveBeenCalledWith('/chat/messages/srv-42')
    expect(result.deleted_count).toBe(1)
  })

  it('editMessage sends message-scoped PATCH with content (2.4)', async () => {
    const resp = { id: 'srv-42', content: 'edited text', updated_at: '' }
    vi.mocked(apiClient.patch).mockResolvedValue({ data: resp })

    const result = await chatApi.editMessage('srv-42', 'edited text')
    expect(vi.mocked(apiClient.patch)).toHaveBeenCalledWith('/chat/messages/srv-42', { content: 'edited text' })
    expect(result.content).toBe('edited text')
  })

  it('reactToMessage posts reaction type', async () => {
    const resp = { message_id: 'm1', reaction: 'like' as const, bookmarked: false }
    vi.mocked(apiClient.post).mockResolvedValue({ data: resp })

    const result = await chatApi.reactToMessage('m1', 'like')
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/chat/messages/m1/react', { type: 'like' })
    expect(result.reaction).toBe('like')
  })

  it('reactToMessage posts bookmark type', async () => {
    const resp = { message_id: 'm1', reaction: null, bookmarked: true }
    vi.mocked(apiClient.post).mockResolvedValue({ data: resp })

    const result = await chatApi.reactToMessage('m1', 'bookmark')
    expect(vi.mocked(apiClient.post)).toHaveBeenCalledWith('/chat/messages/m1/react', { type: 'bookmark' })
    expect(result.bookmarked).toBe(true)
  })

  it('removeMessageReaction sends DELETE with type param', async () => {
    const resp = { message_id: 'm1', reaction: null, bookmarked: false }
    vi.mocked(apiClient.delete).mockResolvedValue({ data: resp })

    const result = await chatApi.removeMessageReaction('m1', 'dislike')
    expect(vi.mocked(apiClient.delete)).toHaveBeenCalledWith('/chat/messages/m1/react', { params: { type: 'dislike' } })
    expect(result.reaction).toBeNull()
  })
})
