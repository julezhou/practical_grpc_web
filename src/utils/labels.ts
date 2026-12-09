// 页面展示用的中文映射：后端枚举值保持原样参与逻辑，仅在界面上转换为中文。

const eventTypeLabels: Record<string, string> = {
  UNKNOWN: '未知事件',
  RAW: '原始消息',
  DEVICE_DISCOVERED: '发现设备',
  SCAN_STARTED: '开始扫描',
  SCAN_COMPLETED: '扫描完成',
  DEVICE_CONNECTED: '设备已连接',
  DEVICE_DISCONNECTED: '设备已断开',
  DATA_WRITTEN: '数据已写入',
  NOTIFICATION: '收到通知',
  RECONNECT_ATTEMPT: '尝试重连',
  RECONNECT_SUCCESS: '重连成功',
  RECONNECT_EXHAUSTED: '重连失败',
}

const eventSourceLabels: Record<string, string> = {
  websocket: '网关推送',
  mock: '演示数据',
  local: '本地操作',
}

const streamModeLabels: Record<string, string> = {
  connecting: '连接中',
  live: '实时事件',
  mock: '模拟事件',
  offline: '事件离线',
}

const dataSourceLabels: Record<string, string> = {
  loading: '连接中',
  live: '实时网关',
  mock: '演示数据',
}

const logLevelLabels: Record<string, string> = {
  INFO: '信息',
  SUCCESS: '成功',
  WARN: '警告',
  ERROR: '错误',
}

const healthStatusLabels: Record<string, string> = {
  UNKNOWN: '未知',
  HEALTH: '正常',
  HEALTHY: '正常',
  UP: '正常',
  OK: '正常',
  DOWN: '异常',
  ERROR: '异常',
}

export function eventTypeLabel(value: string): string {
  return eventTypeLabels[value] ?? '其他事件'
}

export function eventSourceLabel(value: string): string {
  return eventSourceLabels[value] ?? '其他来源'
}

export function streamModeLabel(value: string): string {
  return streamModeLabels[value] ?? '事件离线'
}

export function dataSourceLabel(value: string): string {
  return dataSourceLabels[value] ?? '连接中'
}

export function logLevelLabel(value: string): string {
  return logLevelLabels[value] ?? '信息'
}

export function healthStatusLabel(value: string): string {
  return healthStatusLabels[value.toUpperCase()] ?? '未知状态'
}

export function agentNameLabel(value: string): string {
  if (!value) return '蓝牙代理服务'
  if (/mock|演示/i.test(value)) return '蓝牙代理（演示）'
  if (/agent|bluetooth|代理|蓝牙/i.test(value)) return '蓝牙代理服务'
  return value
}

export const eventTypeOptions = Object.entries(eventTypeLabels).map(([value, label]) => ({
  value,
  label,
}))

export const eventSourceOptions = Object.entries(eventSourceLabels).map(([value, label]) => ({
  value,
  label,
}))
