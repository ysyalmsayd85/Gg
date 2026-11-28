import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { getWebSocket, destroyWebSocket } from '@/lib/api/websocket'

class MockWebSocket {
  static OPEN = 1
  static CONNECTING = 0
  static CLOSED = 3
  readyState: number = MockWebSocket.CONNECTING
  onopen: (() => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  url: string
  sent: string[] = []
  constructor(url: string) {
    this.url = url
  }
  close() {
    this.readyState = MockWebSocket.CLOSED
    this.onclose?.()
  }
  send(data: string) {
    this.sent.push(data)
  }
}

vi.stubGlobal('WebSocket', MockWebSocket)

vi.mock('@/lib/api/client', () => ({
  getAccessToken: vi.fn((): string | null => 'mock-token'),
}))

vi.mock('@/lib/api/constants', () => ({
  API_BASE_URL: 'http://localhost:8000/api/v1',
}))

import { getAccessToken } from '@/lib/api/client'

describe('BayanWebSocket', () => {
  beforeEach(() => {
    vi.mocked(getAccessToken).mockReturnValue('mock-token')
    destroyWebSocket()
  })

  afterEach(() => {
    destroyWebSocket()
  })

  it('connects to a user channel', () => {
    const ws = getWebSocket()
    ws.connect('user1')
    expect(ws.isConnected).toBe(false)
  })

  it('T4.1: carries no token in the handshake URL', () => {
    const ws = getWebSocket()
    ws.connect('user1')
    const mock = (ws as any).ws as MockWebSocket
    expect(mock.url).toBe('ws://localhost:8000/api/v1/ws/user1')
    expect(mock.url).not.toContain('token=')
  })

  it('T4.1: sends auth as the first message after open', () => {
    const ws = getWebSocket()
    ws.connect('user1')
    const mock = (ws as any).ws as MockWebSocket
    expect(mock.sent).toHaveLength(0)
    mock.onopen?.()
    expect(mock.sent).toEqual([JSON.stringify({ type: 'auth', token: 'mock-token' })])
  })

  it('T4.1: skips the auth message when no access token exists', () => {
    vi.mocked(getAccessToken).mockReturnValue(null)
    const ws = getWebSocket()
    ws.connect('user1')
    const mock = (ws as any).ws as MockWebSocket
    mock.onopen?.()
    expect(mock.sent).toHaveLength(0)
  })

  it('disconnect cleans up and notifies disconnected', () => {
    const ws = getWebSocket()
    ws.connect('user1')
    const statusHandler = vi.fn()
    ws.onStatus(statusHandler)
    ws.disconnect()
    expect(statusHandler).toHaveBeenCalledWith('disconnected')
  })

  it('reuses existing connection', () => {
    const ws = getWebSocket()
    ws.connect('user1')
    // Simulate connection open
    const mock = (ws as any).ws as MockWebSocket
    if (mock) {
      mock.readyState = MockWebSocket.OPEN
      mock.onopen?.()
    }
    ws.connect('user1') // should be noop
    expect(ws.isConnected).toBe(true)
  })

  it('onMessage handler receives parsed data', () => {
    const ws = getWebSocket()
    const handler = vi.fn()
    ws.onMessage(handler)
    ws.connect('user1')
    const mock = (ws as any).ws as MockWebSocket
    mock?.onmessage?.({ data: JSON.stringify({ type: 'test', payload: 'hello' }) })
    expect(handler).toHaveBeenCalledWith({ type: 'test', payload: 'hello' })
  })

  it('onStatus handler receives status updates', () => {
    const ws = getWebSocket()
    const handler = vi.fn()
    ws.onStatus(handler)
    ws.connect('user1')
    const mock = (ws as any).ws as MockWebSocket
    mock?.onopen?.()
    expect(handler).toHaveBeenCalledWith('connected')
  })

  it('onMessage unsubscribe works', () => {
    const ws = getWebSocket()
    const handler = vi.fn()
    const unsubscribe = ws.onMessage(handler)
    unsubscribe()
    ws.connect('user1')
    const mock = (ws as any).ws as MockWebSocket
    mock?.onmessage?.({ data: JSON.stringify({}) })
    expect(handler).not.toHaveBeenCalled()
  })

  it('onStatus unsubscribe works', () => {
    const ws = getWebSocket()
    const handler = vi.fn()
    const unsubscribe = ws.onStatus(handler)
    unsubscribe()
    ws.connect('user1')
    const mock = (ws as any).ws as MockWebSocket
    mock?.onopen?.()
    expect(handler).not.toHaveBeenCalled()
  })

  it('send queues data when connected', () => {
    const ws = getWebSocket()
    ws.connect('user1')
    const mock = (ws as any).ws as MockWebSocket
    mock!.readyState = MockWebSocket.OPEN
    const sendSpy = vi.spyOn(mock!, 'send')
    ws.send({ action: 'ping' })
    expect(sendSpy).toHaveBeenCalledWith(JSON.stringify({ action: 'ping' }))
  })

  it('ping sends string "ping"', () => {
    const ws = getWebSocket()
    ws.connect('user1')
    const mock = (ws as any).ws as MockWebSocket
    mock!.readyState = MockWebSocket.OPEN
    const sendSpy = vi.spyOn(mock!, 'send')
    ws.ping()
    expect(sendSpy).toHaveBeenCalledWith('ping')
  })

  it('auto-reconnects on unexpected close', () => {
    vi.useFakeTimers()
    const ws = getWebSocket()
    ws.connect('user1')
    const mock = (ws as any).ws as MockWebSocket
    const statusHandler = vi.fn()
    ws.onStatus(statusHandler)

    // Simulate unexpected close
    mock!.onclose?.()
    expect(statusHandler).toHaveBeenCalledWith('disconnected')

    // Advance timers to trigger reconnect
    vi.advanceTimersByTime(1000)
    expect((ws as any).reconnectAttempt).toBeGreaterThanOrEqual(1)

    vi.useRealTimers()
  })

  it('does not reconnect on intentional close', () => {
    vi.useFakeTimers()
    const ws = getWebSocket()
    ws.connect('user1')
    ws.disconnect()

    const reconnectSpy = vi.spyOn(ws as any, 'scheduleReconnect')
    vi.advanceTimersByTime(5000)
    expect(reconnectSpy).not.toHaveBeenCalled()

    vi.useRealTimers()
  })

  it('notifies error on WebSocket construction failure', () => {
    vi.stubGlobal('WebSocket', class BrokenWs {
      constructor() { throw new Error('fail') }
      static OPEN = 1; static CONNECTING = 0; static CLOSED = 3
      close() {}
    } as any)

    const ws = getWebSocket()
    const handler = vi.fn()
    ws.onStatus(handler)
    ws.connect('user1')
    expect(handler).toHaveBeenCalledWith('error')

    vi.unstubAllGlobals()
  })

  it('getWebSocket returns singleton', () => {
    const ws1 = getWebSocket()
    const ws2 = getWebSocket()
    expect(ws1).toBe(ws2)
  })

  it('destroyWebSocket disconnects and resets singleton', () => {
    const ws = getWebSocket()
    ws.connect('user1')
    destroyWebSocket()
    const ws2 = getWebSocket()
    expect(ws2).not.toBe(ws)
    expect(ws2.isConnected).toBe(false)
  })

  it('isConnected returns false when not connected', () => {
    const ws = getWebSocket()
    expect(ws.isConnected).toBe(false)
  })

  it('ignores non-JSON messages', () => {
    const ws = getWebSocket()
    const handler = vi.fn()
    ws.onMessage(handler)
    ws.connect('user1')
    const mock = (ws as any).ws as MockWebSocket
    mock?.onmessage?.({ data: 'pong' })
    expect(handler).not.toHaveBeenCalled()
  })
})
