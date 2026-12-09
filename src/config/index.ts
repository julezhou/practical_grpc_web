/**
 * 项目环境配置
 */
export const appConfig = {
  // 环境名称
  env: import.meta.env.VITE_APP_ENV,

  // 应用名称
  title: import.meta.env.VITE_APP_TITLE,

  // API请求地址
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '/api',

  // WebSocket 地址；留空时按当前页面 host 推导 /ws
  wsUrl: import.meta.env.VITE_WS_URL || '',

  // WebSocket 事件订阅主题
  eventTopic: import.meta.env.VITE_WS_EVENT_TOPIC || '/receive/events',

  // 请求超时时间
  timeout: Number(import.meta.env.VITE_API_TIMEOUT) || 15000,

  // 是否调试
  debug: import.meta.env.VITE_APP_DEBUG === 'true',

  // 是否启用Mock
  useMock: import.meta.env.VITE_USE_MOCK === 'true',
}

export default appConfig

// import appConfig from '@/config'
//
// console.log(appConfig.apiBaseUrl)
