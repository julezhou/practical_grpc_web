import { ref } from 'vue'
import appConfig from '@/config'
import { normalizeEvent } from '@/api/agent'
import { createMockEvent } from '@/api/mock'
import type { AgentEvent, StreamMode } from '@/types'

interface StompFrame {
  command: string
  headers: Record<string, string>
  body: string
}

const RECONNECT_DELAY = 5000
// 后端长时间不可用时停止自动重连，避免控制台反复报错、页面状态频繁抖动
const MAX_RECONNECT_ATTEMPTS = 5

function resolveWsUrl(): string {
  if (appConfig.wsUrl) return appConfig.wsUrl
  if (typeof window === 'undefined') return 'ws://127.0.0.1:8000/ws'
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws`
}

function parseFrame(chunk: string): StompFrame | null {
  const text = chunk.replace(/\r/g, '')
  if (!text.trim()) return null

  const lines = text.split('\n')
  const command = lines.shift()?.trim() ?? ''
  if (!command) return null

  const headers: Record<string, string> = {}
  while (lines.length > 0) {
    const line = lines.shift() ?? ''
    if (line === '') break
    const separator = line.indexOf(':')
    if (separator > 0) {
      headers[line.slice(0, separator).trim()] = line.slice(separator + 1).trim()
    }
  }

  return { command, headers, body: lines.join('\n') }
}

export function useEventStream(onEvent: (event: AgentEvent) => void) {
  const socketConnected = ref(false)
  const mode = ref<StreamMode>('connecting')

  let socket: WebSocket | null = null
  let reconnectTimer: number | undefined
  let mockTimer: number | undefined
  let heartbeatTimer: number | undefined
  let disposed = false
  let reconnectAttempts = 0

  function sendFrame(command: string, headers: Record<string, string> = {}, body = '') {
    if (!socket || socket.readyState !== WebSocket.OPEN) return
    const lines = [
      command,
      ...Object.entries(headers).map(([key, value]) => `${key}:${value}`),
      '',
      body,
    ]
    socket.send(`${lines.join('\n')}\0`)
  }

  function stopMock() {
    if (mockTimer !== undefined) {
      window.clearInterval(mockTimer)
      mockTimer = undefined
    }
  }

  function startMock() {
    if (!appConfig.useMock) {
      mode.value = 'offline'
      return
    }
    mode.value = 'mock'
    if (mockTimer !== undefined) return
    onEvent(createMockEvent())
    mockTimer = window.setInterval(() => onEvent(createMockEvent()), 5000)
  }

  function startHeartbeat() {
    if (heartbeatTimer !== undefined) return
    heartbeatTimer = window.setInterval(() => {
      if (socket?.readyState === WebSocket.OPEN) socket.send('\n')
    }, 10000)
  }

  function stopHeartbeat() {
    if (heartbeatTimer !== undefined) {
      window.clearInterval(heartbeatTimer)
      heartbeatTimer = undefined
    }
  }

  function scheduleReconnect() {
    if (disposed || reconnectTimer !== undefined) return
    reconnectAttempts += 1
    if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      mode.value = 'offline'
      return
    }
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = undefined
      start()
    }, RECONNECT_DELAY)
  }

  function handleMessage(raw: string) {
    const chunks = raw.split('\0')
    for (const chunk of chunks) {
      const frame = parseFrame(chunk)
      if (!frame) continue

      if (frame.command === 'CONNECTED') {
        socketConnected.value = true
        reconnectAttempts = 0
        mode.value = 'live'
        startHeartbeat()
        sendFrame('SUBSCRIBE', {
          id: 'sub-events',
          destination: appConfig.eventTopic,
        })
        sendFrame('SUBSCRIBE', {
          id: 'sub-messages',
          destination: '/receive/messages',
        })
        continue
      }

      if (frame.command === 'MESSAGE') {
        const event = normalizeEvent(frame.body, 'websocket')
        if (event) {
          stopMock()
          mode.value = 'live'
          onEvent(event)
        }
      }
    }
  }

  function start() {
    if (disposed) return
    mode.value = 'connecting'

    try {
      socket = new WebSocket(resolveWsUrl())
    } catch {
      startMock()
      scheduleReconnect()
      return
    }

    socket.onopen = () => {
      sendFrame('CONNECT', {
        'accept-version': '1.2',
        'heart-beat': '10000,10000',
      })
    }

    socket.onmessage = (message) => handleMessage(String(message.data ?? ''))

    socket.onerror = () => {
      socketConnected.value = false
    }

    socket.onclose = () => {
      socketConnected.value = false
      stopHeartbeat()
      startMock()
      scheduleReconnect()
    }
  }

  function dispose() {
    disposed = true
    stopMock()
    stopHeartbeat()
    if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer)
    if (socket) {
      socket.onopen = null
      socket.onmessage = null
      socket.onerror = null
      socket.onclose = null
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close()
      }
      socket = null
    }
  }

  return { socketConnected, mode, start, dispose }
}
