/**
 * 环境配置集中入口。
 *
 * 组件和 API 层只依赖这里导出的 appConfig，不直接读取 import.meta.env，
 * 这样切换代理、超时或 WebSocket 地址时只需要改环境变量。
 */

/** 把当前页面 HTTP 地址转换成 WebSocket 地址 */
function defaultWebSocketUrl(): string {
  if (typeof window === 'undefined') return 'ws://127.0.0.1:8000/ws'
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/ws`
}

export const appConfig = {
  /** 应用标题 */
  title: import.meta.env.VITE_APP_TITLE || '蓝牙代理控制台',
  /** 运行环境标识：development / production */
  env: import.meta.env.VITE_APP_ENV || 'development',
  /** HTTP 接口基地址，开发期固定为 /api，由 Vite 代理转发 */
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '/api',
  /** 请求超时时间，单位毫秒 */
  timeout: Number(import.meta.env.VITE_API_TIMEOUT) || 15000,
  /** 原生 WebSocket 完整地址；不使用 STOMP，连接后直接收发 JSON 文本帧 */
  wsUrl: import.meta.env.VITE_WS_URL || defaultWebSocketUrl(),
  /** WebSocket 下行帧通道（与 Java AgentEventPublisher.EVENT_CHANNEL 对齐） */
  wsEventChannel: 'events',
  wsEchoChannel: 'echo',
  wsSystemChannel: 'system',
} as const

export default appConfig
