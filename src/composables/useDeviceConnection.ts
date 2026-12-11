import { reactive } from 'vue'
import { agentApi } from '@/api'
import appConfig from '@/config'
import { useStomp } from './useStomp'

/**
 * 蓝牙设备连接与 MAC 回填编排。
 * 此处连接的是 Agent 扫描发现的“蓝牙设备”，回填的 MAC 写回“预设设备”表单。
 *
 * 数据流：
 * 1. 调用 AgentDeviceController.connectDevice 提交连接命令；
 * 2. 同时订阅 STOMP 事件，尝试从 DEVICE_CONNECTED 等事件中提取 MAC；
 * 3. 后端已实现事件转发，正常情况下能从 /receive/events 拿到真实连接结果；
 *    若事件尚未到达（超时），则退化为使用台账中已有 MAC 或 deviceId。
 *
 * 后端事件转发已打通，前端无需改调用方即可自动拿到真实连接结果。
 */

interface ConnectionState {
  connecting: boolean
  connectedDeviceId: string
  connectedMac: string
  /** mac 来源：连接事件 / 台账已有 MAC / 蓝牙设备标识 */
  source: string
  message: string
}

const state = reactive<ConnectionState>({
  connecting: false,
  connectedDeviceId: '',
  connectedMac: '',
  source: '',
  message: '',
})

const { connect, subscribe } = useStomp()

/** 等待连接事件的回调集合；一次只处理一个连接请求，但保留数组便于扩展 */
const macResolvers: Array<(mac: string) => void> = []

/** 把各种常见写法统一成 AA:BB:CC:DD:EE:FF */
function normalizeMac(value: unknown): string | null {
  if (typeof value !== 'string') return null

  const cleaned = value
    .trim()
    .replace(/^0x/i, '')
    .replace(/[\s:._-]/g, '')
    .toUpperCase()

  if (!/^[0-9A-F]{12}$/.test(cleaned)) return null
  const groups = cleaned.match(/.{2}/g)
  return groups ? groups.join(':') : null
}

/** 从事件对象里递归查找 MAC 字段，兼容 camelCase 与 snake_case */
function searchMac(value: unknown, depth = 0): string | null {
  if (value === null || value === undefined || depth > 4) return null

  const directMac = normalizeMac(value)
  if (directMac) return directMac

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = searchMac(item, depth + 1)
      if (found) return found
    }
    return null
  }

  if (typeof value === 'object') {
    const object = value as Record<string, unknown>
    for (const key of [
      'deviceMac',
      'device_mac',
      'address',
      'mac',
      'deviceId',
      'device_id',
      'bleAddress',
    ]) {
      const found = normalizeMac(object[key])
      if (found) return found
    }
    for (const item of Object.values(object)) {
      const found = searchMac(item, depth + 1)
      if (found) return found
    }
  }

  return null
}

/** 解析 STOMP 帧正文：可能是纯 MAC 字符串，也可能是 JSON 事件 */
export function extractMacFromEvent(body: string): string | null {
  const direct = normalizeMac(body)
  if (direct) return direct

  try {
    return searchMac(JSON.parse(body) as unknown)
  } catch {
    return null
  }
}

/** 在指定时间内等待带 MAC 的连接事件 */
function waitForMac(timeoutMs: number): Promise<string | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      const index = macResolvers.indexOf(handler)
      if (index >= 0) macResolvers.splice(index, 1)
      resolve(null)
    }, timeoutMs)

    const handler = (mac: string): void => {
      clearTimeout(timer)
      const index = macResolvers.indexOf(handler)
      if (index >= 0) macResolvers.splice(index, 1)
      resolve(mac)
    }

    macResolvers.push(handler)
  })
}

// 模块级注册一次“监听全部消息”的回调，事件日志页也使用同一约定
subscribe('*', (frame) => {
  const mac = extractMacFromEvent(frame.body)
  if (!mac) return
  macResolvers.slice().forEach((resolver) => resolver(mac))
})

export interface ConnectionResult {
  /** 最终回填到表单的 MAC */
  mac: string
  /** MAC 来源说明 */
  source: string
  /** 后端返回的提交结果文案 */
  message: string
}

/**
 * 连接蓝牙设备并回填 MAC 到预设设备表单。
 *
 * @param deviceId 蓝牙设备标识，优先使用台账中的 deviceMac（等于 Agent 的 device_id）
 * @param timeoutMs 连接超时与事件等待时间
 * @param fallbackMac 台账中已有的 MAC；后端未转发事件时使用
 * @param autoSubscribeNotifications 连接后是否恢复通知订阅，来自界面开关
 */
export async function connectAndFillMac(
  deviceId: string,
  timeoutMs = 5000,
  fallbackMac = '',
  autoSubscribeNotifications = true,
): Promise<ConnectionResult | null> {
  if (!deviceId.trim()) {
    state.message = '请先填写蓝牙设备 ID 或选择预设设备'
    return null
  }

  state.connecting = true
  state.message = '命令已提交，正在等待连接结果…'
  state.connectedDeviceId = deviceId.trim()
  state.connectedMac = ''
  state.source = ''

  // 主动订阅默认回声主题与事件主题，后端补齐转发后可直接生效
  connect([appConfig.wsTopic, '/receive/events'])

  const waitResult = waitForMac(Math.min(timeoutMs, 8000))
  const targetDeviceId = deviceId.trim()

  try {
    const { commandId } = await agentApi.connectDevice({
      deviceId: targetDeviceId,
      timeoutMs,
      autoSubscribeNotifications,
    })

    const eventMac = await waitResult
    const mac = eventMac ?? normalizeMac(targetDeviceId) ?? normalizeMac(fallbackMac) ?? ''
    const source = eventMac
      ? '连接事件'
      : normalizeMac(targetDeviceId)
        ? '蓝牙设备标识（deviceId）'
        : fallbackMac
          ? '台账已有 MAC'
          : ''

    state.connectedMac = mac
    state.source = source
    const message = `连接命令已下发 command_id=${commandId}；MAC 来源：${source || '未获取到'}`
    state.message = message
    return { mac, source, message }
  } catch (error) {
    state.message = error instanceof Error ? error.message : '连接命令提交失败'
    return null
  } finally {
    state.connecting = false
  }
}

/** 断开当前蓝牙设备，复用 AgentDeviceController.disconnectDevice */
export async function disconnectCurrent(): Promise<boolean> {
  if (!state.connectedDeviceId) return false
  try {
    await agentApi.disconnectDevice(state.connectedDeviceId)
    state.message = `已提交断开命令：${state.connectedDeviceId}`
    return true
  } catch (error) {
    state.message = error instanceof Error ? error.message : '断开命令提交失败'
    return false
  }
}

export function useDeviceConnection() {
  return { state, connectAndFillMac, disconnectCurrent }
}
