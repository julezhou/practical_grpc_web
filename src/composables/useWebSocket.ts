import { reactive } from 'vue'
import appConfig from '@/config'

/**
 * 原生 WebSocket 客户端（不采用 STOMP 协议，不拼接 CONNECT/SUBSCRIBE/SEND 帧）。
 *
 * Web 与 Java 之间所有蓝牙实时通信统一使用端点 /ws 收发 UTF-8 JSON 文本帧：
 *
 * 上行（Web -> Java）：
 *   {"type": "ping",    "data": "可选回显内容"}
 *   {"type": "message", "data": "要发送的文本"}
 *
 * 下行（Java -> Web）：
 *   {
 *     "channel": "events | echo | system",
 *     "type":    "device_discovered | device_connected | scan_started | echo | pong | ...",
 *     "tenantId": "...", "agentId": "...", "messageId": "...", "sentAt": "...",
 *     "data": { ... }
 *   }
 *
 * channel 说明：
 *   - events：Agent 蓝牙实时事件（发现/连接/断开/GATT 通知/扫描/命令回执/会话）
 *   - echo  ：文本回声响应
 *   - system：连接确认、pong、错误提示
 *
 * 前端通过 subscribe(channel, callback) 在本地按 channel 分发，
 * 不向服务端发送任何订阅帧——连接建立后服务端即持续广播。
 */

type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error'

/** 统一帧结构（下行） */
export interface WsFrame {
  /** 通道：events / echo / system */
  channel: string
  /** 帧类型 */
  type: string
  tenantId?: string
  agentId?: string
  messageId?: string
  sentAt?: string
  data?: unknown
  /** 原始 JSON 文本，便于日志与 MAC 提取等场景直接使用 */
  body: string
}

/** 界面展示用消息记录 */
export interface WsMessage {
  id: number
  /** in=收到，out=发出，system=连接状态 */
  direction: 'in' | 'out' | 'system'
  /** 通道标识（便于事件日志筛选） */
  channel: string
  /** 帧类型 */
  type: string
  body: string
  time: string
}

/** 模块级共享状态：多个页面共用同一条 WebSocket 连接与日志 */
const state = reactive({
  status: 'idle' as ConnectionStatus,
  error: '',
  messages: [] as WsMessage[],
})

let socket: WebSocket | null = null
let nextMessageId = 1
/** 是否由用户主动断开；主动断开时不触发自动重连 */
let manualClosed = false
/** 断线重连定时器 */
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
/** 重连间隔（毫秒） */
const RECONNECT_DELAY = 3000

/** channel -> 本地回调集合；'*' 表示监听全部通道 */
const listeners = new Map<string, Set<(frame: WsFrame) => void>>()

/** 追加一条界面日志，最多保留 100 条 */
function addMessage(
  direction: WsMessage['direction'],
  channel: string,
  type: string,
  body: string,
): void {
  state.messages.unshift({
    id: nextMessageId++,
    direction,
    channel,
    type,
    body,
    time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
  })
  if (state.messages.length > 100) {
    state.messages.splice(100)
  }
}

/** 解析服务端文本帧；非法 JSON 时构造一个 echo 兜底帧 */
function parseFrame(raw: string): WsFrame {
  try {
    const parsed = JSON.parse(raw) as Omit<WsFrame, 'body'>
    if (parsed && typeof parsed === 'object' && typeof parsed.type === 'string') {
      return {
        ...parsed,
        channel: parsed.channel || 'echo',
        body: raw,
      }
    }
  } catch {
    // 非 JSON 文本按回声展示
  }
  return { channel: 'echo', type: 'echo', data: raw, body: raw }
}

/** 分发一帧消息给匹配的本地监听者 */
function dispatchFrame(raw: string): void {
  const frame = parseFrame(raw)
  addMessage('in', frame.channel, frame.type, raw)
  listeners.get(frame.channel)?.forEach((callback) => callback(frame))
  // 全通道监听者（如 MAC 回填、事件日志页）
  if (frame.channel !== '*') {
    listeners.get('*')?.forEach((callback) => callback(frame))
  }
}

/** 清除待执行的重连定时器 */
function clearReconnectTimer(): void {
  if (reconnectTimer !== null) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
}

/**
 * 建立原生 WebSocket 连接；重复调用时复用现有连接。
 * 连接就绪后无需发送任何订阅帧，服务端直接广播事件。
 */
function connect(): void {
  if (
    socket &&
    (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)
  ) {
    return
  }

  clearReconnectTimer()
  manualClosed = false
  state.status = 'connecting'
  state.error = ''

  try {
    socket = new WebSocket(appConfig.wsUrl)
  } catch (error) {
    state.status = 'error'
    state.error = error instanceof Error ? error.message : 'WebSocket 地址非法'
    return
  }

  socket.onopen = () => {
    state.status = 'connected'
    state.error = ''
    addMessage('system', 'system', 'connected', 'WebSocket 已连接（原生 JSON 帧）')
  }

  socket.onmessage = (event: MessageEvent<string>) => {
    const raw = typeof event.data === 'string' ? event.data : String(event.data)
    dispatchFrame(raw)
  }

  socket.onerror = () => {
    state.status = 'error'
    state.error = 'WebSocket 连接异常，请确认 Java 网关已启动'
  }

  socket.onclose = () => {
    state.status = 'idle'
    addMessage('system', 'system', 'closed', 'WebSocket 已断开')
    socket = null

    // 非主动断开时自动重连，保证蓝牙实时事件链路稳定恢复
    if (!manualClosed) {
      clearReconnectTimer()
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null
        connect()
      }, RECONNECT_DELAY)
    }
  }
}

/**
 * 登记本地通道监听；不向服务端发送订阅帧。
 *
 * @param channel 通道名：events / echo / system，或 '*' 表示全部通道
 * @param callback 收到匹配帧时触发
 */
function subscribe(channel: string, callback: (frame: WsFrame) => void): void {
  if (!listeners.has(channel)) {
    listeners.set(channel, new Set())
  }
  listeners.get(channel)?.add(callback)
}

/**
 * 发送一帧 JSON 文本消息。
 *
 * @param type 消息类型，例如 message / ping
 * @param data 负载，可为字符串、对象或 null
 * @returns 是否真正发出
 */
function send(type: string, data?: unknown): boolean {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    state.error = 'WebSocket 尚未连接，无法发送消息'
    return false
  }

  const raw = JSON.stringify({ type, data: data ?? null })
  socket.send(raw)
  addMessage('out', 'out', type, raw)
  return true
}

/** 主动断开连接（不触发自动重连） */
function disconnect(): void {
  manualClosed = true
  clearReconnectTimer()
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.close()
  }
  socket = null
  state.status = 'idle'
}

/** 清空界面消息记录，不影响已登记的监听回调 */
function clearMessages(): void {
  state.messages.splice(0, state.messages.length)
}

export function useWebSocket() {
  return {
    state,
    connect,
    disconnect,
    subscribe,
    send,
    clearMessages,
  }
}
