import { reactive } from 'vue'

/** 一条 HTTP 请求记录，供“拓展功能 / 请求记录”页面展示 */
export interface RequestLogEntry {
  id: number
  method: string
  url: string
  /** success / error */
  status: 'success' | 'error'
  /** HTTP 状态码或业务 code；网络异常时为 0 */
  code: number
  /** 耗时，单位毫秒 */
  durationMs: number
  /** 本地时间文本 */
  time: string
  /** 结果说明或错误信息 */
  message: string
}

// 模块级状态：所有 API 调用共享同一份请求日志
const state = reactive({
  logs: [] as RequestLogEntry[],
  nextId: 1,
})

/** 写入一条日志，最新记录排在最前，最多保留 50 条 */
function addLog(entry: Omit<RequestLogEntry, 'id' | 'time'>): void {
  state.logs.unshift({
    ...entry,
    id: state.nextId++,
    time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
  })
  if (state.logs.length > 50) {
    state.logs.splice(50)
  }
}

/** 清空请求日志 */
function clearLogs(): void {
  state.logs.splice(0, state.logs.length)
}

/** 请求日志 composable：API 层写，拓展页面读，双方不互相依赖 */
export function useRequestLog() {
  return {
    logs: state.logs,
    addLog,
    clearLogs,
  }
}
