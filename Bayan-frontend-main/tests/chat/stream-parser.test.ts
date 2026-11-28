import { describe, it, expect } from 'vitest'
import { SseLineBuffer, parseChatStreamEvent } from '@/lib/chat/stream-parser'

describe('SseLineBuffer', () => {
  it('returns only complete lines and buffers partials', () => {
    const buf = new SseLineBuffer()
    expect(buf.push('data: {"content":"a"}\ndata: {"con')).toEqual([
      'data: {"content":"a"}',
    ])
    expect(buf.push('tent":"b"}\n')).toEqual([
      'data: {"content":"b"}',
    ])
  })

  it('handles multi-line chunks', () => {
    const buf = new SseLineBuffer()
    expect(buf.push('a\nb\nc')).toEqual(['a', 'b'])
    expect(buf.push('\nd\n')).toEqual(['c', 'd'])
  })
})

describe('parseChatStreamEvent', () => {
  it('skips empty and [DONE] sentinels', () => {
    expect(parseChatStreamEvent('')).toEqual({ kind: 'skip' })
    expect(parseChatStreamEvent('   ')).toEqual({ kind: 'skip' })
    expect(parseChatStreamEvent('[DONE]')).toEqual({ kind: 'skip' })
  })

  it('marks garbage payloads as unparseable', () => {
    expect(parseChatStreamEvent('<html>oops</html>')).toEqual({ kind: 'unparseable' })
    expect(parseChatStreamEvent('not json at all')).toEqual({ kind: 'unparseable' })
  })

  it('maps typed error events', () => {
    expect(parseChatStreamEvent(JSON.stringify({ type: 'error', code: 'RATE_LIMITED' })))
      .toEqual({ kind: 'error', code: 'RATE_LIMITED', message: undefined })
    expect(parseChatStreamEvent(JSON.stringify({ type: 'error', message: 'boom' })))
      .toEqual({ kind: 'error', code: undefined, message: 'boom' })
  })

  it('maps done events with conversation id', () => {
    expect(parseChatStreamEvent(JSON.stringify({ type: 'done', conversation_id: 'c1' })))
      .toEqual({ kind: 'conversation_done', conversationId: 'c1' })
    expect(parseChatStreamEvent(JSON.stringify({ type: 'done' })))
      .toEqual({ kind: 'conversation_done', conversationId: undefined })
  })

  it('maps done events carrying the server message id (T3.4)', () => {
    expect(parseChatStreamEvent(JSON.stringify({ type: 'done', message_id: 'srv-42' })))
      .toEqual({ kind: 'conversation_done', messageId: 'srv-42' })
    expect(
      parseChatStreamEvent(
        JSON.stringify({ type: 'done', conversation_id: 'c1', message_id: 'srv-42' }),
      ),
    ).toEqual({ kind: 'conversation_done', conversationId: 'c1', messageId: 'srv-42' })
  })

  it('extracts chunk text from content, text or delta shapes', () => {
    expect(parseChatStreamEvent(JSON.stringify({ content: 'hello' })))
      .toEqual({ kind: 'chunk', text: 'hello' })
    expect(parseChatStreamEvent(JSON.stringify({ text: 'world' })))
      .toEqual({ kind: 'chunk', text: 'world' })
    expect(parseChatStreamEvent(JSON.stringify({ choices: [{ delta: { content: '!' } }] })))
      .toEqual({ kind: 'chunk', text: '!' })
    expect(parseChatStreamEvent(JSON.stringify({})))
      .toEqual({ kind: 'chunk', text: '' })
  })

  it('prefers content over fallback fields', () => {
    expect(parseChatStreamEvent(JSON.stringify({ content: 'a', text: 'b' })))
      .toEqual({ kind: 'chunk', text: 'a' })
  })
})
