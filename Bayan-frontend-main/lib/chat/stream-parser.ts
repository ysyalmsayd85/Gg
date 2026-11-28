/**
 * SSE stream parsing for the Bayan chat endpoint.
 *
 * The backend streams typed `data: <json>\n\n` events terminated by a
 * `{"type":"done"}` event. Payload shapes vary (OpenAI-style deltas, plain
 * text chunks and typed protocol events), so every event is normalized into a
 * discriminated union the hook can switch on.
 */

export interface ChatStreamPayload {
  type?: string
  content?: string
  text?: string
  code?: string
  message?: string
  conversation_id?: string
  message_id?: string
  choices?: { delta?: { content?: string } }[]
}

export type ChatStreamEvent =
  | { kind: 'skip' }
  | { kind: 'unparseable' }
  | { kind: 'error'; code?: string; message?: string }
  | { kind: 'conversation_done'; conversationId?: string; messageId?: string }
  | { kind: 'chunk'; text: string }

/**
 * Accumulates raw stream bytes and emits only complete lines, keeping any
 * partial trailing line buffered until the next chunk completes it.
 */
export class SseLineBuffer {
  private buffer = ''

  push(chunkText: string): string[] {
    this.buffer += chunkText
    const lines = this.buffer.split('\n')
    this.buffer = lines.pop() || ''
    return lines
  }
}

export function parseChatStreamEvent(rawData: string): ChatStreamEvent {
  if (!rawData.trim() || rawData === '[DONE]') return { kind: 'skip' }

  let parsed: ChatStreamPayload | null = null
  try {
    parsed = JSON.parse(rawData) as ChatStreamPayload | null
  } catch {
    parsed = null
  }

  if (!parsed || typeof parsed !== 'object') return { kind: 'unparseable' }

  if (parsed.type === 'error') {
    return { kind: 'error', code: parsed.code, message: parsed.message }
  }
  if (parsed.type === 'done') {
    return {
      kind: 'conversation_done',
      conversationId: parsed.conversation_id,
      messageId: parsed.message_id,
    }
  }

  const chunk = parsed.content || parsed.text || parsed.choices?.[0]?.delta?.content || ''
  return { kind: 'chunk', text: chunk }
}
