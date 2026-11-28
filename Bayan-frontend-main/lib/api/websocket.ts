'use client'

import { API_BASE_URL } from './constants'
import { getAccessToken } from './client'

type MessageHandler = (data: Record<string, unknown>) => void
type StatusHandler = (status: 'connecting' | 'connected' | 'disconnected' | 'error') => void

const WS_RECONNECT_BASE_MS = 1000
const WS_RECONNECT_MAX_MS = 30000

class BayanWebSocket {
  private ws: WebSocket | null = null
  private userId: string | null = null
  private messageHandlers: Set<MessageHandler> = new Set()
  private statusHandlers: Set<StatusHandler> = new Set()
  private reconnectAttempt = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private intentionalClose = false

  connect(userId: string) {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return
    }

    this.userId = userId
    this.intentionalClose = false
    this.notifyStatus('connecting')

    const parsed = new URL(API_BASE_URL)
    parsed.protocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:'
    // R11 [BE contract]: the access token must NOT appear in the handshake URL
    // (proxy/access-log leakage). The server instead requires the FIRST frame
    // to be `{"type":"auth","token":...}` (see websocket_router.py).
    const base = `${parsed.origin}/api/v1/ws/${userId}`

    try {
      this.ws = new WebSocket(base)
    } catch {
      this.notifyStatus('error')
      this.scheduleReconnect()
      return
    }

    this.ws.onopen = () => {
      this.reconnectAttempt = 0
      // R11: authenticate with the first frame, never in the URL. When no
      // access token is available nothing is sent and the server closes the
      // socket (auth timeout) — the close handler takes it from there.
      const token = getAccessToken()
      if (token && this.ws) {
        this.ws.send(JSON.stringify({ type: 'auth', token }))
      }
      this.notifyStatus('connected')
    }

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as Record<string, unknown>
        this.messageHandlers.forEach((handler) => handler(data))
      } catch {
        // non-JSON message (e.g. "pong") — ignore
      }
    }

    this.ws.onclose = () => {
      if (!this.intentionalClose) {
        this.notifyStatus('disconnected')
        this.scheduleReconnect()
      }
    }

    this.ws.onerror = () => {
      this.notifyStatus('error')
    }
  }

  disconnect() {
    this.intentionalClose = true
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.userId = null
    this.notifyStatus('disconnected')
  }

  onMessage(handler: MessageHandler): () => void {
    this.messageHandlers.add(handler)
    return () => this.messageHandlers.delete(handler)
  }

  onStatus(handler: StatusHandler): () => void {
    this.statusHandlers.add(handler)
    return () => this.statusHandlers.delete(handler)
  }

  send(data: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data))
    }
  }

  ping() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send('ping')
    }
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }

  private notifyStatus(status: Parameters<StatusHandler>[0]) {
    this.statusHandlers.forEach((handler) => handler(status))
  }

  private scheduleReconnect() {
    if (this.intentionalClose || !this.userId) return
    const delay = Math.min(
      WS_RECONNECT_BASE_MS * Math.pow(2, this.reconnectAttempt),
      WS_RECONNECT_MAX_MS,
    )
    this.reconnectAttempt++
    this.reconnectTimer = setTimeout(() => {
      if (this.userId && !this.intentionalClose) {
        this.connect(this.userId)
      }
    }, delay)
  }
}

let instance: BayanWebSocket | null = null

export function getWebSocket(): BayanWebSocket {
  if (!instance) {
    instance = new BayanWebSocket()
  }
  return instance
}

export function destroyWebSocket(): void {
  if (instance) {
    instance.disconnect()
    instance = null
  }
}
