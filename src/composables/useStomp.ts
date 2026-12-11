import { reactive } from 'vue'
import appConfig from '@/config'

/**
 * 轻量 STOMP over WebSocket 客户端。
 *
 * 后端 WebSocketConfig 注册的是原生 STOMP 端点 /ws（未启用 SockJS），
 * 因此这里不引入 stompjs/sockjs，只用浏览器原生 WebSocket 拼装 STOMP 帧，
 * 减少依赖的同时保持通信逻辑完全可控。
 */

type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error'

interface StompFrame {
  command: string
  headers: Record<string, string>
  body: string
}

/** 界面展示用消息记录 */
export interface StompMessage {
  id: number
  /** in=收到，out=发出，system=连接状态 */
  direction: 'in' | 'out' | 'system'
  destination: string
  body: string
  time: string
}

/** 解析一帧 STOMP 文本：COMMAND\nheader:value\n\nbody */
function decodeFrame(raw: string): StompFrame | null {
  if (!raw.trim()) return null

  const lines = raw.split('\n').map((line) => line.replace(/\r$/, ''))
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

/** 构造带 STOMP 结束符 \0 的帧字符串 */
function buildFrame(command: string, headers: Record<string, string>, body = ''): string {
  const headerLines = Object.entries(headers)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}:${value}`)
    .join('\n')
  return `${command}\n${headerLines}\n\n${body}\0`
}

const state = reactive({
  status: 'idle' as ConnectionStatus,
  error: '',
  messages: [] as StompMessage[],
})

// 模块级单例：多个页面共享同一条 WebSocket 连接
let socket: WebSocket | null = null
let buffer = ''
let nextMessageId = 1

/** 目标主题 -> 回调集合；连接尚未建立时也允许先登记 */
const subscriptions = new Map<string, Set<(frame: StompFrame) => void>>()
/** 已经向服务端发送过 SUBSCRIBE 的主题，避免重复订阅 */
const subscribedTopics = new Set<string>()

function addMessage(direction: StompMessage['direction'], destination: string, body: string): void {
  state.messages.unshift({
    id: nextMessageId++,
    direction,
    destination,
    body,
    time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
  })
  if (state.messages.length > 100) {
    state.messages.splice(100)
  }
}

function sendFrame(command: string, headers: Record<string, string>, body = ''): void {
  if (!socket || socket.readyState !== WebSocket.OPEN) return
  socket.send(buildFrame(command, headers, body))
}

/**
 * '*' 只是前端内部的“接收全部消息”回调约定，不是服务端主题，
 * 因此登记回调但不向 STOMP 服务端发送 SUBSCRIBE，避免订阅到无意义的 '*' 主题。
 */
function isWildcardListener(destination: string): boolean {
  return destination === '*'
}

/** 收到 CONNECTED 后补发所有已登记的订阅 */
function flushSubscriptions(): void {
  subscriptions.forEach((_, destination) => {
    if (isWildcardListener(destination) || subscribedTopics.has(destination)) return
    sendFrame('SUBSCRIBE', { id: `sub-${subscribedTopics.size + 1}`, destination })
    subscribedTopics.add(destination)
  })
}

function handleFrame(frame: StompFrame): void {
  switch (frame.command) {
    case 'CONNECTED':
      state.status = 'connected'
      state.error = ''
      addMessage('system', '', 'WebSocket 已连接')
      flushSubscriptions()
      break

    case 'MESSAGE': {
      const destination = frame.headers.destination ?? '未知主题'
      addMessage('in', destination, frame.body)
      subscriptions.get(destination)?.forEach((callback) => callback(frame))
      // 也通知未精确匹配主题的监听者（例如事件日志页自定义主题）
      subscriptions.get('*')?.forEach((callback) => callback(frame))
      break
    }

    case 'ERROR':
      state.error = frame.headers.message || frame.body || 'WebSocket 错误'
      addMessage('system', '', state.error)
      break

    default:
      break
  }
}

/** 建立连接；重复调用时复用现有连接 */
function connect(topics: string[] = [appConfig.wsTopic]): void {
  topics.forEach((topic) => subscribe(topic, () => {}))

  if (
    socket &&
    (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)
  ) {
    return
  }

  state.status = 'connecting'
  state.error = ''
  buffer = ''
  subscribedTopics.clear()

  try {
    socket = new WebSocket(appConfig.wsUrl)
  } catch (error) {
    state.status = 'error'
    state.error = error instanceof Error ? error.message : 'WebSocket 地址非法'
    return
  }

  socket.onopen = () => {
    // 使用 STOMP 1.1，避免 1.2 对 host 头的强制要求
    sendFrame('CONNECT', { 'accept-version': '1.1', 'heart-beat': '0,0' })
  }

  socket.onmessage = (event: MessageEvent<string>) => {
    buffer += typeof event.data === 'string' ? event.data : String(event.data)

    // 服务端心跳是单个换行，不构成完整 STOMP 帧，直接忽略
    while (buffer.includes('\0')) {
      const end = buffer.indexOf('\0')
      const raw = buffer.slice(0, end)
      buffer = buffer.slice(end + 1)
      const frame = decodeFrame(raw)
      if (frame) handleFrame(frame)
    }
  }

  socket.onerror = () => {
    state.status = 'error'
    state.error = 'WebSocket 连接异常，请确认 Java 网关已启动'
  }

  socket.onclose = () => {
    state.status = 'idle'
    subscribedTopics.clear()
    addMessage('system', '', 'WebSocket 已断开')
    // 关键：断开后必须重置 socket 引用，否则下次 connect 会误判为“已连接”而跳过重建
    socket = null
  }
}

/** 订阅主题；callback 收到消息后被立即调用 */
function subscribe(destination: string, callback: (frame: StompFrame) => void): void {
  if (!subscriptions.has(destination)) {
    subscriptions.set(destination, new Set())
  }
  subscriptions.get(destination)?.add(callback)

  if (
    state.status === 'connected' &&
    !isWildcardListener(destination) &&
    !subscribedTopics.has(destination)
  ) {
    sendFrame('SUBSCRIBE', { id: `sub-${subscribedTopics.size + 1}`, destination })
    subscribedTopics.add(destination)
  }
}

/** 向指定 STOMP 目标发送消息；返回是否真正发出 */
function send(destination: string, body: string): boolean {
  if (state.status !== 'connected' || !socket) {
    state.error = 'WebSocket 尚未连接，无法发送消息'
    return false
  }

  const fullDestination = destination.startsWith(appConfig.wsSendPrefix)
    ? destination
    : `${appConfig.wsSendPrefix}${destination.startsWith('/') ? destination : `/${destination}`}`

  const byteLength = new TextEncoder().encode(body).length
  sendFrame(
    'SEND',
    {
      destination: fullDestination,
      'content-type': 'text/plain;charset=UTF-8',
      'content-length': String(byteLength),
    },
    body,
  )
  addMessage('out', fullDestination, body)
  return true
}

/** 主动断开连接 */
function disconnect(): void {
  if (socket && socket.readyState === WebSocket.OPEN) {
    sendFrame('DISCONNECT', {})
  }
  socket?.close()
  socket = null
  state.status = 'idle'
}

/** 清空界面消息记录，不影响订阅关系 */
function clearMessages(): void {
  state.messages.splice(0, state.messages.length)
}

export function useStomp() {
  return {
    state,
    connect,
    disconnect,
    subscribe,
    send,
    clearMessages,
  }
}
