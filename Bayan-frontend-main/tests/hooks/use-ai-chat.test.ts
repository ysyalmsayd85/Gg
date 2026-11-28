import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useAIChat } from '@/lib/hooks/use-ai-chat'
import { useChatStore } from '@/lib/stores/chat-store'
import { useLanguageStore } from '@/lib/stores/language-store'
import { toast } from 'sonner'

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}))

function createMockReader(chunks: string[]) {
  let i = 0
  const encoder = new TextEncoder()
  return {
    read: vi.fn(async () => {
      if (i >= chunks.length) return { done: true, value: undefined as never }
      const value = encoder.encode(chunks[i])
      i++
      return { done: false, value }
    }),
    cancel: vi.fn(),
    releaseLock: vi.fn(),
  }
}

function createMockResponse(chunks: string[]) {
  const reader = createMockReader(chunks)
  return {
    ok: true,
    body: { getReader: () => reader },
  }
}

vi.mock('@/lib/api/chat', () => ({
  chatApi: {
    sendMessageStream: vi.fn(),
    regenerateMessageStream: vi.fn(),
    getHistory: vi.fn(),
    saveHistoryLocally: vi.fn(),
    loadHistoryLocally: vi.fn(),
    clearHistory: vi.fn(),
    clearHistoryLocally: vi.fn(),
    listConversations: vi.fn(),
    createConversation: vi.fn(),
    renameConversation: vi.fn(),
    togglePinConversation: vi.fn(),
    toggleArchiveConversation: vi.fn(),
    deleteConversation: vi.fn(),
    deleteMessage: vi.fn(),
  },
}))

describe('useAIChat', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    useLanguageStore.setState({ language: 'ar', direction: 'rtl' })
    useChatStore.setState({
      messages: [],
      conversations: [],
      activeConversationId: null,
      isStreaming: false,
      isLoadingHistory: false,
      error: null,
    })
    const { chatApi } = await import('@/lib/api/chat')
    vi.mocked(chatApi.getHistory).mockResolvedValue([])
    vi.mocked(chatApi.loadHistoryLocally).mockReturnValue([])
    vi.mocked(chatApi.listConversations).mockImplementation(() =>
      Promise.resolve(useChatStore.getState().conversations),
    )
    vi.mocked(chatApi.createConversation).mockResolvedValue({ id: '', title: '', created_at: '' })
    vi.mocked(chatApi.renameConversation).mockResolvedValue(undefined)
    vi.mocked(chatApi.clearHistory).mockResolvedValue(undefined)
    // togglePinConversation and toggleArchiveConversation are set per-test
    vi.mocked(chatApi.deleteConversation).mockResolvedValue(undefined)
    vi.mocked(chatApi.deleteMessage).mockResolvedValue({ deleted_count: 1 })
    // sendMessageStream / regenerateMessageStream are set per-test
  })

  it('returns initial state', async () => {
    const { result } = renderHook(() => useAIChat())
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))
    expect(result.current.messages).toEqual([])
    expect(result.current.isStreaming).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it('loads history from API on mount', async () => {
    const { chatApi } = await import('@/lib/api/chat')
    const history = [{ id: 'h1', role: 'assistant' as const, content: 'Hello' }]
    vi.mocked(chatApi.getHistory).mockResolvedValue(history)

    const { result } = renderHook(() => useAIChat())
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

    expect(chatApi.getHistory).toHaveBeenCalledOnce()
    expect(result.current.messages).toEqual(history)
  })

  it('falls back to local history when API returns empty', async () => {
    const { chatApi } = await import('@/lib/api/chat')
    const localHistory = [{ id: 'l1', role: 'user' as const, content: 'Local' }]
    vi.mocked(chatApi.loadHistoryLocally).mockReturnValue(localHistory)

    const { result } = renderHook(() => useAIChat())
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

    expect(chatApi.loadHistoryLocally).toHaveBeenCalledOnce()
    expect(result.current.messages).toEqual(localHistory)
  })

  it('falls back to local history when API fails', async () => {
    const { chatApi } = await import('@/lib/api/chat')
    vi.mocked(chatApi.getHistory).mockRejectedValue(new Error('API error'))
    const localHistory = [{ id: 'l1', role: 'user' as const, content: 'Local' }]
    vi.mocked(chatApi.loadHistoryLocally).mockReturnValue(localHistory)

    const { result } = renderHook(() => useAIChat())
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

    expect(chatApi.loadHistoryLocally).toHaveBeenCalledOnce()
    expect(result.current.messages).toEqual(localHistory)
  })

  it('sendMessage sends message and handles streaming response', async () => {
    const { chatApi } = await import('@/lib/api/chat')
    const mockResponse = createMockResponse([
      'data: {"content":"Hello"}\n',
      'data: {"content":" world"}\n',
      'data: [DONE]\n',
    ])
    vi.mocked(chatApi.sendMessageStream).mockResolvedValue(mockResponse as unknown as Response)

    const { result } = renderHook(() => useAIChat())
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

    await act(async () => {
      await result.current.sendMessage('Hi')
    })

    expect(chatApi.sendMessageStream).toHaveBeenCalledWith('Hi', [], expect.any(AbortSignal), undefined, undefined, undefined, undefined)
    expect(result.current.messages).toHaveLength(2)
    expect(result.current.messages[0].role).toBe('user')
    expect(result.current.messages[0].content).toBe('Hi')
    expect(result.current.messages[1].role).toBe('assistant')
    expect(result.current.messages[1].content).toBe('Hello world')
  })

  it('sendMessage includes prior messages in history for context', async () => {
    const { chatApi } = await import('@/lib/api/chat')
    const mockResponse = createMockResponse([
      'data: {"content":"Reply"}\n',
      'data: [DONE]\n',
    ])
    vi.mocked(chatApi.sendMessageStream).mockResolvedValue(mockResponse as unknown as Response)

    useChatStore.setState({
      messages: [
        { id: 'p1', role: 'user', content: 'Prior Q' },
        { id: 'p2', role: 'assistant', content: 'Prior A' },
      ],
    })

    const { result } = renderHook(() => useAIChat())
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

    await act(async () => {
      await result.current.sendMessage('Follow-up')
    })

    expect(chatApi.sendMessageStream).toHaveBeenCalledTimes(1)
    const historyArg = vi.mocked(chatApi.sendMessageStream).mock.calls[0][1]
    expect(historyArg).toHaveLength(2)
    expect(historyArg[0]).toEqual({ role: 'user', content: 'Prior Q' })
    expect(historyArg[1]).toEqual({ role: 'assistant', content: 'Prior A' })
  })

  it('sendMessage does nothing for empty text', async () => {
    const { chatApi } = await import('@/lib/api/chat')

    const { result } = renderHook(() => useAIChat())
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

    await act(async () => {
      await result.current.sendMessage('   ')
    })

    expect(chatApi.sendMessageStream).not.toHaveBeenCalled()
  })

  it('sendMessage does nothing when already streaming', async () => {
    const { chatApi } = await import('@/lib/api/chat')
    useChatStore.setState({ isStreaming: true })

    const { result } = renderHook(() => useAIChat())
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

    await act(async () => {
      await result.current.sendMessage('Hi')
    })

    expect(chatApi.sendMessageStream).not.toHaveBeenCalled()
  })

  it('sendMessage handles errors gracefully', async () => {
    const { chatApi } = await import('@/lib/api/chat')
    vi.mocked(chatApi.sendMessageStream).mockRejectedValue(new Error('Network error'))

    const { result } = renderHook(() => useAIChat())
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

    await act(async () => {
      await result.current.sendMessage('Hi')
    })

    expect(chatApi.sendMessageStream).toHaveBeenCalledWith('Hi', [], expect.any(AbortSignal), undefined, undefined, undefined, undefined)
    await waitFor(() => {
      expect(result.current.isStreaming).toBe(false)
      expect(result.current.error).toBe('تعذر الاتصال بالمساعد. يرجى المحاولة لاحقًا.')
    })
  })

  it('sendMessage handles AbortError by returning silently', async () => {
    const { chatApi } = await import('@/lib/api/chat')
    const abortError = new DOMException('The operation was aborted', 'AbortError')
    vi.mocked(chatApi.sendMessageStream).mockRejectedValue(abortError)

    const { result } = renderHook(() => useAIChat())
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

    await act(async () => {
      await result.current.sendMessage('Hi')
    })

    expect(chatApi.sendMessageStream).toHaveBeenCalledWith('Hi', [], expect.any(AbortSignal), undefined, undefined, undefined, undefined)
    await waitFor(() => expect(result.current.isStreaming).toBe(false))
    expect(result.current.error).toBeNull()
  })

  it('shows a friendly error instead of appending unparseable stream data', async () => {
    const { chatApi } = await import('@/lib/api/chat')
    const mockResponse = createMockResponse([
      'data: plain-text-without-quotes\n',
      'data: [DONE]\n',
    ])
    vi.mocked(chatApi.sendMessageStream).mockResolvedValue(mockResponse as unknown as Response)

    const { result } = renderHook(() => useAIChat())
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

    await act(async () => {
      await result.current.sendMessage('Hi')
    })

    expect(result.current.messages[1].content).toBe('')
    expect(result.current.error).toBe('تعذر قراءة رد المساعد.')
  })

  it('cancelStream aborts and updates last assistant', async () => {
    const { result } = renderHook(() => useAIChat())

    useChatStore.setState({
      messages: [
        { id: 'u1', role: 'user', content: 'Hi' },
        { id: 'a1', role: 'assistant', content: 'Partial', streaming: true },
      ],
      isStreaming: true,
    })

    act(() => result.current.cancelStream())

    expect(result.current.isStreaming).toBe(false)
  })

  it('clearMessages clears store and API', async () => {
    const { chatApi } = await import('@/lib/api/chat')

    useChatStore.setState({
      messages: [{ id: 'm1', role: 'user', content: 'test' }],
    })

    const { result } = renderHook(() => useAIChat())
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

    act(() => result.current.clearMessages())

    expect(result.current.messages).toEqual([])
    expect(chatApi.clearHistoryLocally).toHaveBeenCalledOnce()
    expect(chatApi.clearHistory).toHaveBeenCalledOnce()
  })

  describe('clearError', () => {
    it('clears the error in store', async () => {
      useChatStore.setState({ error: 'Some error' })
      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))
      act(() => result.current.clearError())
      expect(result.current.error).toBeNull()
    })
  })

  describe('retryLastMessage', () => {
    it('resends the last user message', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      const mockResponse = createMockResponse(['data: [DONE]\n'])
      vi.mocked(chatApi.sendMessageStream).mockResolvedValue(mockResponse as unknown as Response)

      useChatStore.setState({
        messages: [
          { id: 'u1', role: 'user', content: 'Hello' },
          { id: 'a1', role: 'assistant', content: 'Hi there' },
          { id: 'u2', role: 'user', content: 'How are you?' },
          { id: 'a2', role: 'assistant', content: 'Good' },
        ],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.retryLastMessage()
      })

      expect(chatApi.sendMessageStream).toHaveBeenCalledWith('How are you?', expect.any(Array), expect.any(AbortSignal), undefined, undefined, undefined, undefined)
    })

    it('does nothing when no user message exists', async () => {
      const { chatApi } = await import('@/lib/api/chat')

      useChatStore.setState({
        messages: [
          { id: 'a1', role: 'assistant', content: 'Hi there' },
        ],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.retryLastMessage()
      })

      expect(chatApi.sendMessageStream).not.toHaveBeenCalled()
    })
  })

  describe('regenerateLastAssistant', () => {
    it('uses POST /chat/regenerate for server-backed user messages (R17)', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      const mockResponse = createMockResponse(['data: {"type":"token","content":"new answer"}\n', 'data: [DONE]\n'])
      vi.mocked(chatApi.regenerateMessageStream).mockResolvedValue(mockResponse as unknown as Response)

      useChatStore.setState({
        activeConversationId: 'conv-1',
        messages: [
          { id: 'srv-u1', role: 'user', content: 'Hello' },
          { id: 'srv-a1', role: 'assistant', content: 'Hi there' },
          { id: 'srv-u2', role: 'user', content: 'How are you?' },
          { id: 'srv-a2', role: 'assistant', content: 'Good' },
        ],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.regenerateLastAssistant()
      })

      expect(chatApi.regenerateMessageStream).toHaveBeenCalledWith('srv-u2', expect.any(AbortSignal))
      expect(chatApi.sendMessageStream).not.toHaveBeenCalled()
      expect(chatApi.deleteMessage).not.toHaveBeenCalled()
      const last = result.current.messages[result.current.messages.length - 1]
      expect(last.role).toBe('assistant')
      expect(last.content).toBe('new answer')
    })

    it('keeps the user message and replaces only the assistant reply', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      const mockResponse = createMockResponse(['data: {"type":"token","content":"fresh"}\n', 'data: [DONE]\n'])
      vi.mocked(chatApi.regenerateMessageStream).mockResolvedValue(mockResponse as unknown as Response)

      useChatStore.setState({
        messages: [
          { id: 'srv-u1', role: 'user', content: 'Hello' },
          { id: 'srv-a1', role: 'assistant', content: 'stale' },
        ],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.regenerateLastAssistant()
      })

      const users = result.current.messages.filter((m) => m.role === 'user')
      expect(users).toHaveLength(1)
      expect(users[0].content).toBe('Hello')
      const assistants = result.current.messages.filter((m) => m.role === 'assistant')
      expect(assistants).toHaveLength(1)
      expect(assistants[0].content).toBe('fresh')
    })

    it('sets the active conversation from the done event', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      const mockResponse = createMockResponse([
        'data: {"type":"token","content":"ok"}\n',
        'data: {"type":"done","conversation_id":"conv-9"}\n',
      ])
      vi.mocked(chatApi.regenerateMessageStream).mockResolvedValue(mockResponse as unknown as Response)

      useChatStore.setState({
        activeConversationId: null,
        messages: [{ id: 'srv-u1', role: 'user', content: 'Hello' }],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.regenerateLastAssistant()
      })

      expect(useChatStore.getState().activeConversationId).toBe('conv-9')
    })

    it('falls back to local resend for client-generated messages', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      const mockResponse = createMockResponse(['data: [DONE]\n'])
      vi.mocked(chatApi.sendMessageStream).mockResolvedValue(mockResponse as unknown as Response)

      useChatStore.setState({
        messages: [
          { id: 'msg-local-user', role: 'user', content: 'Hello', isLocal: true },
          { id: 'msg-local-assistant', role: 'assistant', content: 'Hi there', isLocal: true },
        ],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.regenerateLastAssistant()
      })

      expect(chatApi.regenerateMessageStream).not.toHaveBeenCalled()
      expect(chatApi.deleteMessage).not.toHaveBeenCalled()
      expect(chatApi.sendMessageStream).toHaveBeenCalledWith('Hello', expect.any(Array), expect.any(AbortSignal), undefined, undefined, undefined, undefined)
    })

    it('best-effort deletes a server assistant reply in the local fallback', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      const mockResponse = createMockResponse(['data: [DONE]\n'])
      vi.mocked(chatApi.sendMessageStream).mockResolvedValue(mockResponse as unknown as Response)

      useChatStore.setState({
        messages: [
          { id: 'msg-local-user', role: 'user', content: 'Hello', isLocal: true },
          { id: 'srv-a1', role: 'assistant', content: 'stale' },
        ],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.regenerateLastAssistant()
      })

      expect(chatApi.regenerateMessageStream).not.toHaveBeenCalled()
      expect(chatApi.deleteMessage).toHaveBeenCalledWith('srv-a1')
    })

    it('surfaces stream errors and drops the empty assistant bubble', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      const mockResponse = createMockResponse(['data: {"type":"error","code":"INTERNAL"}\n', 'data: [DONE]\n'])
      vi.mocked(chatApi.regenerateMessageStream).mockResolvedValue(mockResponse as unknown as Response)

      useChatStore.setState({
        messages: [
          { id: 'srv-u1', role: 'user', content: 'Hello' },
          { id: 'srv-a1', role: 'assistant', content: 'stale' },
        ],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.regenerateLastAssistant()
      })

      expect(result.current.error).not.toBeNull()
      expect(useChatStore.getState().isStreaming).toBe(false)
      const last = result.current.messages[result.current.messages.length - 1]
      expect(last.role).toBe('user')
    })

    it('does nothing when streaming is in progress', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      useChatStore.setState({ isStreaming: true })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.regenerateLastAssistant()
      })

      expect(chatApi.sendMessageStream).not.toHaveBeenCalled()
      expect(chatApi.regenerateMessageStream).not.toHaveBeenCalled()
    })
  })

  describe('stopVoiceInput', () => {
    it('does not throw when no active recognition', () => {
      const { result } = renderHook(() => useAIChat())
      expect(() => act(() => result.current.stopVoiceInput())).not.toThrow()
    })
  })

  describe('startVoiceInput (L-10)', () => {
    // Instances are collected rather than captured as `lastRecognition = this`:
    // that alias trips @typescript-eslint/no-this-alias, and the tempting
    // `self` is the jsdom window, not the instance — which silently turned
    // every onerror/onend/onresult below into a no-op.
    const created: MockSpeechRecognition[] = []
    const lastRecognition = () => created[created.length - 1] ?? null

    class MockSpeechRecognition {
      lang = ''
      continuous = false
      interimResults = false
      onresult: ((event: { results: { transcript: string }[][] }) => void) | null = null
      onerror: (() => void) | null = null
      onend: (() => void) | null = null
      start = vi.fn()
      abort = vi.fn()
      constructor() {
        created.push(this)
      }
    }

    const setRecognition = (value: unknown) => {
      ;(window as unknown as Record<string, unknown>).webkitSpeechRecognition = value
    }

    beforeEach(() => {
      created.length = 0
      setRecognition(MockSpeechRecognition)
    })

    afterEach(() => {
      setRecognition(undefined)
    })

    it('rejects after the 30s timeout when recognition never settles', async () => {
      vi.useFakeTimers()
      try {
        const { result } = renderHook(() => useAIChat())
        const promise = result.current.startVoiceInput()
        const assertion = expect(promise).rejects.toThrow('VOICE_INPUT_TIMEOUT')
        await vi.advanceTimersByTimeAsync(30_000)
        await assertion
      } finally {
        vi.useRealTimers()
      }
    })

    it('rejects when recognition errors without a result', async () => {
      const { result } = renderHook(() => useAIChat())
      const promise = result.current.startVoiceInput()
      const assertion = expect(promise).rejects.toThrow('VOICE_INPUT_FAILED')
      act(() => lastRecognition()?.onerror?.())
      await assertion
    })

    it('rejects when recognition ends without a result', async () => {
      const { result } = renderHook(() => useAIChat())
      const promise = result.current.startVoiceInput()
      const assertion = expect(promise).rejects.toThrow('VOICE_INPUT_FAILED')
      act(() => lastRecognition()?.onend?.())
      await assertion
    })

    it('resolves with the transcript when recognition succeeds', async () => {
      const { result } = renderHook(() => useAIChat())
      const promise = result.current.startVoiceInput()
      act(() => lastRecognition()?.onresult?.({ results: [[{ transcript: 'hello' }]] }))
      await expect(promise).resolves.toBe('hello')
    })

    it('resolves with an empty string when SpeechRecognition is unavailable', async () => {
      setRecognition(undefined)
      const { result } = renderHook(() => useAIChat())
      await expect(result.current.startVoiceInput()).resolves.toBe('')
    })
  })

  describe('unmount cleanup (L-11)', () => {
    it('aborts the in-flight stream on unmount', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      let capturedSignal: AbortSignal | undefined
      vi.mocked(chatApi.sendMessageStream).mockImplementation(
        (_text, _history, signal) => {
          capturedSignal = signal
          return new Promise<Response>(() => {})
        },
      )

      const { result, unmount } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      act(() => {
        void result.current.sendMessage('Hi')
      })
      await waitFor(() => expect(capturedSignal).toBeDefined())

      expect(capturedSignal?.aborted).toBe(false)
      unmount()
      expect(capturedSignal?.aborted).toBe(true)
    })
  })

  describe('createConversation', () => {
    it('creates a conversation via API and adds to store', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      const newConv = { id: 'conv-1', title: 'New Chat', created_at: new Date().toISOString() }
      vi.mocked(chatApi.createConversation).mockResolvedValue(newConv)

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.createConversation()
      })

      expect(chatApi.createConversation).toHaveBeenCalledOnce()
      expect(result.current.activeConversationId).toBe('conv-1')
    })

    it('handles API failure gracefully', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      vi.mocked(chatApi.createConversation).mockRejectedValue(new Error('API error'))

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.createConversation()
      })

      expect(chatApi.createConversation).toHaveBeenCalledOnce()
    })
  })

  describe('selectConversation', () => {
    it('sets active conversation in store', async () => {
      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      act(() => result.current.selectConversation('conv-42'))
      expect(result.current.activeConversationId).toBe('conv-42')
    })
  })

  describe('renameConversation', () => {
    it('renames conversation via API and updates store', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      chatApi.renameConversation = vi.fn().mockResolvedValue(undefined)

      useChatStore.setState({
        conversations: [{ id: 'c1', title: 'Old', is_pinned: false, is_archived: false, created_at: '', updated_at: '' }],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.renameConversation('c1', 'New Title')
      })

      const conv = useChatStore.getState().conversations.find((c: { id: string }) => c.id === 'c1')
      expect(conv?.title).toBe('New Title')
    })

    it('handles rename API failure gracefully', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      chatApi.renameConversation = vi.fn().mockRejectedValue(new Error('API error'))

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.renameConversation('c1', 'New Title')
      })

      expect(chatApi.renameConversation).toHaveBeenCalledWith('c1', 'New Title')
    })
  })

  describe('togglePinConversation', () => {
    it('toggles pin state via API', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      chatApi.togglePinConversation = vi.fn().mockResolvedValue({ is_pinned: true })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.togglePinConversation('c1')
      })

      expect(chatApi.togglePinConversation).toHaveBeenCalledWith('c1')
    })

    it('updates store pin state on success', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      chatApi.togglePinConversation = vi.fn().mockResolvedValue({ is_pinned: true })

      useChatStore.setState({
        conversations: [{ id: 'c1', title: 'Test', is_pinned: false, is_archived: false, created_at: '', updated_at: '' }],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.togglePinConversation('c1')
      })

      const conv = useChatStore.getState().conversations.find((x: { id: string }) => x.id === 'c1')
      expect(conv?.is_pinned).toBe(true)
    })
  })

  describe('toggleArchiveConversation', () => {
    it('toggles archive state via API', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      chatApi.toggleArchiveConversation = vi.fn().mockResolvedValue({ is_archived: true })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.toggleArchiveConversation('c1')
      })

      expect(chatApi.toggleArchiveConversation).toHaveBeenCalledWith('c1')
    })

    it('updates store archive state on success', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      chatApi.toggleArchiveConversation = vi.fn().mockResolvedValue({ is_archived: true })

      useChatStore.setState({
        conversations: [{ id: 'c1', title: 'Test', is_pinned: false, is_archived: false, created_at: '', updated_at: '' }],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.toggleArchiveConversation('c1')
      })

      const conv = useChatStore.getState().conversations.find((x: { id: string }) => x.id === 'c1')
      expect(conv?.is_archived).toBe(true)
    })
  })

  describe('deleteConversation', () => {
    it('deletes conversation via API', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      vi.mocked(chatApi.deleteConversation).mockResolvedValue(undefined)

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.deleteConversation('c1')
      })

      expect(chatApi.deleteConversation).toHaveBeenCalledWith('c1')
    })

    it('clears store conversations and messages when deleting the active conversation (T3.4)', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      vi.mocked(chatApi.deleteConversation).mockResolvedValue(undefined)

      useChatStore.setState({
        activeConversationId: 'c1',
        conversations: [{ id: 'c1', title: 'Test', is_pinned: false, is_archived: false, created_at: '', updated_at: '' }],
        messages: [{ id: 'm1', role: 'user', content: 'test' }],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.deleteConversation('c1')
      })

      expect(useChatStore.getState().conversations).toHaveLength(0)
      expect(useChatStore.getState().messages).toHaveLength(0)
    })

    it('keeps visible messages when deleting a non-active conversation (T3.4)', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      vi.mocked(chatApi.deleteConversation).mockResolvedValue(undefined)

      useChatStore.setState({
        activeConversationId: 'active-conv',
        conversations: [
          { id: 'c1', title: 'Other', is_pinned: false, is_archived: false, created_at: '', updated_at: '' },
          { id: 'active-conv', title: 'Current', is_pinned: false, is_archived: false, created_at: '', updated_at: '' },
        ],
        messages: [{ id: 'm1', role: 'user', content: 'still here' }],
      })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.deleteConversation('c1')
      })

      expect(useChatStore.getState().conversations).toHaveLength(1)
      expect(useChatStore.getState().activeConversationId).toBe('active-conv')
      expect(useChatStore.getState().messages).toHaveLength(1)
      expect(useChatStore.getState().messages[0].content).toBe('still here')
    })
  })

  describe('conversation operation failure reporting (D3)', () => {
    // This suite uses the real language store, so t() resolves real
    // translations. Pin English here so the assertions below are stable.
    const useEnglish = () => useLanguageStore.setState({ language: 'en', direction: 'ltr' })

    it('reports a failed new-chat create instead of failing silently', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      vi.mocked(chatApi.createConversation).mockRejectedValue(new Error('500'))

      const { result } = renderHook(() => useAIChat())
      useEnglish()
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.createConversation()
      })

      expect(toast.error).toHaveBeenCalledWith('Could not start a new chat. Please try again.')
      expect(useChatStore.getState().conversations).toEqual([])
    })

    it('reports a failed rename and keeps the old title in the store', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      vi.mocked(chatApi.renameConversation).mockRejectedValue(new Error('500'))
      useChatStore.setState({
        conversations: [
          { id: 'c1', title: 'Old', is_pinned: false, is_archived: false, created_at: '', updated_at: '' },
        ],
      })

      const { result } = renderHook(() => useAIChat())
      useEnglish()
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.renameConversation('c1', 'New')
      })

      expect(toast.error).toHaveBeenCalledWith('Could not rename the chat.')
      expect(useChatStore.getState().conversations[0].title).toBe('Old')
    })

    it('reports a failed pin toggle', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      vi.mocked(chatApi.togglePinConversation).mockRejectedValue(new Error('500'))
      useChatStore.setState({
        conversations: [
          { id: 'c1', title: 'T', is_pinned: false, is_archived: false, created_at: '', updated_at: '' },
        ],
      })

      const { result } = renderHook(() => useAIChat())
      useEnglish()
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.togglePinConversation('c1')
      })

      expect(toast.error).toHaveBeenCalledWith('Could not update the pin.')
      expect(useChatStore.getState().conversations[0].is_pinned).toBe(false)
    })

    it('reports a failed archive toggle', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      vi.mocked(chatApi.toggleArchiveConversation).mockRejectedValue(new Error('500'))
      useChatStore.setState({
        conversations: [
          { id: 'c1', title: 'T', is_pinned: false, is_archived: false, created_at: '', updated_at: '' },
        ],
      })

      const { result } = renderHook(() => useAIChat())
      useEnglish()
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.toggleArchiveConversation('c1')
      })

      expect(toast.error).toHaveBeenCalledWith('Could not archive the chat.')
      expect(useChatStore.getState().conversations[0].is_archived).toBe(false)
    })

    it('reports a failed delete and keeps the conversation in the list', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      vi.mocked(chatApi.deleteConversation).mockRejectedValue(new Error('500'))
      useChatStore.setState({
        conversations: [
          { id: 'c1', title: 'T', is_pinned: false, is_archived: false, created_at: '', updated_at: '' },
        ],
      })

      const { result } = renderHook(() => useAIChat())
      useEnglish()
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.deleteConversation('c1')
      })

      expect(toast.error).toHaveBeenCalledWith('Could not delete the chat.')
      expect(useChatStore.getState().conversations).toHaveLength(1)
    })

    it('confirms successful conversation mutations', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      vi.mocked(chatApi.renameConversation).mockResolvedValue(undefined)
      vi.mocked(chatApi.togglePinConversation).mockResolvedValue({ is_pinned: true } as never)
      vi.mocked(chatApi.deleteConversation).mockResolvedValue(undefined)
      useChatStore.setState({
        conversations: [
          { id: 'c1', title: 'Old', is_pinned: false, is_archived: false, created_at: '', updated_at: '' },
        ],
      })

      const { result } = renderHook(() => useAIChat())
      useEnglish()
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.renameConversation('c1', 'New')
        await result.current.togglePinConversation('c1')
        await result.current.deleteConversation('c1')
      })

      expect(toast.success).toHaveBeenCalledWith('Chat renamed')
      expect(toast.success).toHaveBeenCalledWith('Chat pinned')
      expect(toast.success).toHaveBeenCalledWith('Chat deleted')
    })
  })

  describe('streamed id reconciliation (T3.4)', () => {
    it('adopts the server message id from the type:"done" payload', async () => {
      const { chatApi } = await import('@/lib/api/chat')
      const mockResponse = createMockResponse([
        'data: {"content":"Answer"}\n',
        'data: {"type":"done","conversation_id":"conv-9","message_id":"srv-msg-42"}\n',
        'data: [DONE]\n',
      ])
      vi.mocked(chatApi.sendMessageStream).mockResolvedValue(mockResponse as unknown as Response)

      useChatStore.setState({ activeConversationId: 'conv-9' })

      const { result } = renderHook(() => useAIChat())
      await waitFor(() => expect(result.current.isLoadingHistory).toBe(false))

      await act(async () => {
        await result.current.sendMessage('Hi')
      })

      const last = result.current.messages[result.current.messages.length - 1]
      expect(last.id).toBe('srv-msg-42')
      expect(last.isLocal).toBe(false)
    })
  })
})
