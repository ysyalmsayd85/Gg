import { describe, it, expect, beforeEach } from 'vitest'
import { useChatStore, generateMsgId } from '@/lib/stores/chat-store'

function makeMsg(role: 'user' | 'assistant', content: string) {
  return { role, content, id: generateMsgId(), streaming: false, created_at: '' }
}

describe('chat-store', () => {
  beforeEach(() => {
    useChatStore.setState({ messages: [], isStreaming: false, isLoadingHistory: false, error: null })
  })

  it('addMessage appends to messages', () => {
    const msg = makeMsg('user', 'Hello')
    useChatStore.getState().addMessage(msg)
    expect(useChatStore.getState().messages).toHaveLength(1)
    expect(useChatStore.getState().messages[0].content).toBe('Hello')
  })

  it('setMessages replaces messages', () => {
    useChatStore.getState().addMessage(makeMsg('user', 'First'))
    useChatStore.getState().setMessages([makeMsg('assistant', 'Only')])
    expect(useChatStore.getState().messages).toHaveLength(1)
    expect(useChatStore.getState().messages[0].role).toBe('assistant')
  })

  it('updateLastAssistant updates the last assistant message', () => {
    useChatStore.getState().addMessage(makeMsg('user', 'Hi'))
    useChatStore.getState().addMessage(makeMsg('assistant', 'Old'))
    useChatStore.getState().updateLastAssistant('New content')
    const msgs = useChatStore.getState().messages
    expect(msgs[msgs.length - 1].content).toBe('New content')
    expect(msgs[msgs.length - 1].streaming).toBe(false)
  })

  it('appendToLastAssistant only works when streaming', () => {
    useChatStore.getState().addMessage(makeMsg('assistant', 'Hello'))
    useChatStore.getState().appendToLastAssistant(' World')
    useChatStore.getState().flushPendingChunks()
    let msgs = useChatStore.getState().messages
    expect(msgs[msgs.length - 1].content).toBe('Hello')

    useChatStore.getState().setStreaming(true)
    useChatStore.getState().addMessage(makeMsg('assistant', 'Stream'))
    useChatStore.getState().appendToLastAssistant(' ing')
    useChatStore.getState().flushPendingChunks()
    msgs = useChatStore.getState().messages
    expect(msgs[msgs.length - 1].content).toBe('Stream ing')
  })

  it('clearMessages empties messages and clears error', () => {
    useChatStore.getState().addMessage(makeMsg('user', 'Hi'))
    useChatStore.getState().setError('Oops')
    useChatStore.getState().clearMessages()
    expect(useChatStore.getState().messages).toEqual([])
    expect(useChatStore.getState().error).toBeNull()
  })

  it('setStreaming does not reset error', () => {
    useChatStore.getState().setError('Err')
    useChatStore.getState().setStreaming(true)
    expect(useChatStore.getState().isStreaming).toBe(true)
    expect(useChatStore.getState().error).toBe('Err')
  })

  it('generateMsgId produces unique ids', () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateMsgId()))
    expect(ids.size).toBe(100)
  })

  describe('reconcileMessageId (T3.4)', () => {
    it('swaps a local id for the server id and clears isLocal', () => {
      useChatStore.getState().addMessage(makeMsg('user', 'Hi'))
      const local = makeMsg('assistant', 'Streamed')
      local.isLocal = true
      useChatStore.getState().addMessage(local)

      useChatStore.getState().reconcileMessageId(local.id, 'srv-42')

      const msgs = useChatStore.getState().messages
      expect(msgs[1].id).toBe('srv-42')
      expect(msgs[1].isLocal).toBe(false)
    })

    it('updates last-assistant tracking when the tracked id changes', () => {
      useChatStore.getState().addMessage(makeMsg('user', 'Q'))
      const assistant = makeMsg('assistant', 'A')
      useChatStore.getState().addMessage(assistant)

      useChatStore.getState().reconcileMessageId(assistant.id, 'srv-a')

      expect(useChatStore.getState().lastAssistantId).toBe('srv-a')
      expect(useChatStore.getState().messages[1].id).toBe('srv-a')
    })

    it('continues streaming appends onto the reconciled message', () => {
      useChatStore.getState().setStreaming(true)
      const assistant = makeMsg('assistant', '')
      assistant.isLocal = true
      useChatStore.getState().addMessage(assistant)
      useChatStore.getState().reconcileMessageId(assistant.id, 'srv-live')

      useChatStore.getState().appendToLastAssistant('chunk')
      useChatStore.getState().flushPendingChunks()

      const msgs = useChatStore.getState().messages
      expect(msgs[0].id).toBe('srv-live')
      expect(msgs[0].content).toBe('chunk')
    })

    it('ignores empty or identical server ids', () => {
      const msg = makeMsg('assistant', 'A')
      useChatStore.getState().addMessage(msg)

      useChatStore.getState().reconcileMessageId(msg.id, '')
      useChatStore.getState().reconcileMessageId(msg.id, msg.id)

      expect(useChatStore.getState().messages[0].id).toBe(msg.id)
    })

    it('ignores unknown local ids', () => {
      useChatStore.getState().addMessage(makeMsg('assistant', 'A'))
      useChatStore.getState().reconcileMessageId('ghost-id', 'srv-x')
      expect(useChatStore.getState().messages[0].id).not.toBe('srv-x')
    })
  })

  it('setLoadingHistory updates isLoadingHistory', () => {
    useChatStore.getState().setLoadingHistory(true)
    expect(useChatStore.getState().isLoadingHistory).toBe(true)
  })

  describe('last-assistant tracking (O(1) streaming updates)', () => {
    it('tracks the newest assistant message across multiple assistants', () => {
      useChatStore.getState().addMessage(makeMsg('assistant', 'A1'))
      useChatStore.getState().addMessage(makeMsg('assistant', 'A2'))
      const state = useChatStore.getState()
      expect(state.lastAssistantId).toBe(state.messages[1].id)
      expect(state.lastAssistantIndex).toBe(1)
    })

    it('updateLastAssistant targets the newest assistant, not an earlier one', () => {
      useChatStore.getState().addMessage(makeMsg('assistant', 'A1'))
      useChatStore.getState().addMessage(makeMsg('user', 'Q'))
      useChatStore.getState().addMessage(makeMsg('assistant', 'A2'))
      useChatStore.getState().updateLastAssistant('Final')
      const msgs = useChatStore.getState().messages
      expect(msgs[0].content).toBe('A1')
      expect(msgs[2].content).toBe('Final')
      expect(msgs[2].streaming).toBe(false)
    })

    it('appendToLastAssistant appends only to the newest assistant', () => {
      useChatStore.getState().addMessage(makeMsg('assistant', 'A1'))
      useChatStore.getState().setStreaming(true)
      useChatStore.getState().addMessage(makeMsg('user', 'Q'))
      useChatStore.getState().addMessage(makeMsg('assistant', ''))
      useChatStore.getState().appendToLastAssistant('chunk')
      useChatStore.getState().flushPendingChunks()
      const msgs = useChatStore.getState().messages
      expect(msgs[0].content).toBe('A1')
      expect(msgs[2].content).toBe('chunk')
    })

    it('recomputes tracking when setMessages replaces history', () => {
      useChatStore.getState().addMessage(makeMsg('assistant', 'Old'))
      const history = [makeMsg('user', 'Hi'), makeMsg('assistant', 'Loaded')]
      useChatStore.getState().setMessages(history)
      const state = useChatStore.getState()
      expect(state.lastAssistantId).toBe(history[1].id)
      expect(state.lastAssistantIndex).toBe(1)
      useChatStore.getState().updateLastAssistant('Edited')
      expect(useChatStore.getState().messages[1].content).toBe('Edited')
    })

    it('recomputes tracking when the tracked message is removed', () => {
      useChatStore.getState().addMessage(makeMsg('assistant', 'A1'))
      const a2 = makeMsg('assistant', 'A2')
      useChatStore.getState().addMessage(a2)
      useChatStore.getState().removeMessage(a2.id)
      const state = useChatStore.getState()
      expect(state.lastAssistantId).toBe(state.messages[0].id)
      expect(state.lastAssistantIndex).toBe(0)
      useChatStore.getState().updateLastAssistant('Back to A1')
      expect(useChatStore.getState().messages[0].content).toBe('Back to A1')
    })

    it('adjusts tracked index when an earlier message is removed', () => {
      useChatStore.getState().addMessage(makeMsg('user', 'Q'))
      useChatStore.getState().addMessage(makeMsg('assistant', 'A1'))
      expect(useChatStore.getState().lastAssistantIndex).toBe(1)
      const removedId = useChatStore.getState().messages[0].id
      useChatStore.getState().removeMessage(removedId)
      expect(useChatStore.getState().lastAssistantIndex).toBe(0)
      useChatStore.getState().updateLastAssistant('Still works')
      expect(useChatStore.getState().messages[0].content).toBe('Still works')
    })

    it('clearMessages resets tracking', () => {
      useChatStore.getState().addMessage(makeMsg('assistant', 'A1'))
      useChatStore.getState().clearMessages()
      const state = useChatStore.getState()
      expect(state.lastAssistantId).toBeNull()
      expect(state.lastAssistantIndex).toBe(-1)
    })

    it('updateLastAssistant is a no-op when no assistant exists', () => {
      useChatStore.getState().addMessage(makeMsg('user', 'Only user'))
      useChatStore.getState().updateLastAssistant('Ghost')
      expect(useChatStore.getState().messages[0].content).toBe('Only user')
    })
  })
})
