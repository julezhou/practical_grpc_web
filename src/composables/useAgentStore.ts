import { computed, reactive } from 'vue'
import { agentInfoApi } from '@/api'
import appConfig from '@/config'
import { useWebSocket } from './useWebSocket'
import type { AgAgentVo, AgentEvent } from '@/types/agent'

/**
 * Agent 会话与蓝牙设备共享状态。
 *
 * 数据来源分两路，互为补充：
 * 1. 拉取：/agent/info/selectList 返回 Agent 会话（含 connectedDevices / adapters 等快照）；
 * 2. 推送：原生 WebSocket /ws 的 events 通道实时推送
 *    device_discovered / device_connected / scan_started 等事件。
 *
 * 本模块把二者收敛为统一的「蓝牙设备」视图与「事件流」，供蓝牙设备页与工作台共用。
 * 与 useDeviceStore（预设设备台账）严格区分：这里只关心 Agent 扫描发现的真实周边设备。
 */

/** 前端统一后的蓝牙设备条目（来自扫描发现事件或已连接设备快照） */
export interface BlePeripheral {
  /** 设备 ID：Agent 范围内用于命令定位的唯一标识（当前后端约定等于 BLE 地址，但语义上独立） */
  deviceId: string
  /** MAC：蓝牙设备的物理地址（扫描结果中的 address 字段，如 AA:BB:CC:DD:EE:FF） */
  mac: string
  /** 广播名（可能为空） */
  name: string
  /** 信号强度（可能为空，越接近 0 信号越强） */
  rssi: number | null
  /** 广播中携带的服务 UUID（用于 mac+service 精准定位） */
  serviceUuids: string[]
  /** 是否已连接 */
  connected: boolean
  /** 最近发现时间（ISO-8601） */
  lastSeenAt: string
}

/** 实时事件流条目（最近 N 条） */
export interface EventEntry {
  id: number
  type: string
  tenantId: string
  agentId: string
  sentAt: string
  /** 事件负载摘要文本 */
  summary: string
  /** 原始负载 */
  data: Record<string, unknown>
}

interface AgentState {
  /** Agent 会话列表（含在线与离线） */
  agents: AgAgentVo[]
  /** 是否正在加载会话 */
  loading: boolean
  /** 错误信息 */
  error: string
  /** 按 deviceId 去重后的蓝牙设备视图 */
  peripherals: BlePeripheral[]
  /** 实时事件流（最近 100 条） */
  events: EventEntry[]
}

const state = reactive<AgentState>({
  agents: [],
  loading: false,
  error: '',
  peripherals: [],
  events: [],
})

/** 事件条目自增 ID */
let nextEventId = 1

/** 从事件负载里提取设备信息，构造 / 更新蓝牙设备视图 */
function upsertPeripheral(data: Record<string, unknown>): void {
  // 用 || 而非 ??：deviceId 可能为空字符串（protobuf 默认值），此时应回退到 address
  const deviceId = String(data.deviceId || data.address || '')
  if (!deviceId) return

  const existing = state.peripherals.find((item) => item.deviceId === deviceId)
  const name = data.name != null ? String(data.name) : ''
  const rssi = data.rssi != null ? Number(data.rssi) : null
  const connected =
    data.connected != null ? Boolean(data.connected) : (existing?.connected ?? false)

  // MAC 取扫描结果中的 address 字段，与 deviceId 严格区分
  const mac = String(data.address ?? data.mac ?? existing?.mac ?? '')
  // 提取广播中的服务 UUID（兼容 service_uuids / serviceUuids 两种写法）
  const rawServices = data.service_uuids ?? data.serviceUuids
  const serviceUuids: string[] = Array.isArray(rawServices)
    ? rawServices.map((item) => String(item)).filter(Boolean)
    : (existing?.serviceUuids ?? [])

  const entry: BlePeripheral = {
    deviceId,
    mac,
    name: name || existing?.name || '',
    rssi: rssi ?? existing?.rssi ?? null,
    serviceUuids,
    connected,
    lastSeenAt: new Date().toISOString(),
  }

  const index = state.peripherals.findIndex((item) => item.deviceId === deviceId)
  if (index >= 0) {
    state.peripherals[index] = entry
  } else {
    state.peripherals.unshift(entry)
  }
}

/**
 * 检测「mac + service UUID」重复：
 * 把按地址 + 服务 UUID 组合分组，若同一组合对应多台设备（deviceId 不同），
 * 视为重复，需前端告警并让用户选择（默认第一台）。
 */
export interface DuplicateGroup {
  /** 定位键：address + service uuid */
  key: string
  address: string
  serviceUuid: string
  /** 该组合下的设备（可能多台） */
  devices: BlePeripheral[]
}

function detectDuplicates(peripherals: BlePeripheral[]): DuplicateGroup[] {
  const groups = new Map<string, BlePeripheral[]>()
  for (const item of peripherals) {
    // 无服务 UUID 时用 MAC 本身作为定位键（仅 mac 定位）
    const keys =
      item.serviceUuids.length > 0
        ? item.serviceUuids.map((svc) => `${item.mac}|${svc}`)
        : [`${item.mac}|`]
    for (const key of keys) {
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(item)
    }
  }

  const result: DuplicateGroup[] = []
  for (const [key, devices] of groups) {
    // 同一组合下按 deviceId 去重后超过 1 台才算重复
    const unique = Array.from(new Map(devices.map((d) => [d.deviceId, d])).values())
    if (unique.length > 1) {
      const [address, serviceUuid] = key.split('|')
      result.push({ key, address, serviceUuid, devices: unique })
    }
  }
  return result
}

/** 事件类型 → 中文摘要 */
function summarize(type: string, data: Record<string, unknown>): string {
  switch (type) {
    case 'device_discovered':
      return `发现设备 ${String(data.address ?? data.deviceId ?? '')}`
    case 'device_updated':
      return `设备更新 ${String(data.address ?? data.deviceId ?? '')}`
    case 'device_connected':
      return `设备已连接 ${String(data.address ?? data.deviceId ?? '')}`
    case 'device_disconnected':
      return `设备已断开 ${String(data.address ?? data.deviceId ?? '')}`
    case 'device_notification':
      return `收到通知 ${String(data.serviceUuid ?? '')}/${String(data.characteristicUuid ?? '')}`
    case 'scan_started':
      return `扫描开始 ${String(data.scanId ?? '')}`
    case 'scan_progress':
      return `扫描进度 ${String(data.discoveredCount ?? '0')} 个设备`
    case 'scan_completed':
      return `扫描完成 ${String(data.discoveredCount ?? '0')} 个设备`
    case 'scan_failed':
      return `扫描失败`
    case 'command_ack':
      return `命令确认 ${String(data.commandId ?? '')}`
    case 'command_result':
      return `命令结果 ${String(data.commandId ?? '')}`
    case 'agent_online':
      return `Agent 上线`
    case 'agent_offline':
      return `Agent 下线`
    case 'agent_status':
      return `Agent 状态报告`
    default:
      return type
  }
}

/** 处理一条 WebSocket events 通道的 JSON 事件，更新设备视图与事件流 */
function handleEvent(body: string): void {
  let event: AgentEvent
  try {
    event = JSON.parse(body) as AgentEvent
  } catch {
    return
  }
  if (!event || typeof event.type !== 'string') return

  // 单条事件处理失败不应中断整条订阅链路，隔离异常
  try {
    // 设备相关事件同步维护设备视图
    const type = event.type
    if (
      type === 'device_discovered' ||
      type === 'device_updated' ||
      type === 'device_connected' ||
      type === 'device_disconnected'
    ) {
      upsertPeripheral(event.data)
      // 连接 / 断开事件直接标记连接状态
      if (type === 'device_connected') {
        const id = String(event.data.deviceId ?? event.data.address ?? '')
        const item = state.peripherals.find((p) => p.deviceId === id)
        if (item) item.connected = true
      } else if (type === 'device_disconnected') {
        const id = String(event.data.deviceId ?? event.data.address ?? '')
        const item = state.peripherals.find((p) => p.deviceId === id)
        if (item) item.connected = false
      }
    }
  } catch (error) {
    // 设备视图更新失败不影响事件流记录
    console.warn('[useAgentStore] 更新设备视图失败:', error)
  }

  state.events.unshift({
    id: nextEventId++,
    type: event.type,
    tenantId: event.tenantId ?? '',
    agentId: event.agentId ?? '',
    sentAt: event.sentAt ?? '',
    summary: summarize(event.type, event.data ?? {}),
    data: event.data ?? {},
  })
  if (state.events.length > 100) {
    state.events.splice(100)
  }
}

/** 加载 Agent 会话列表，并把已连接设备并入设备视图 */
async function loadAgents(): Promise<void> {
  state.loading = true
  state.error = ''
  try {
    state.agents = await agentInfoApi.selectList(false)
    // 已连接设备快照并入设备视图（事件未到时也能看到连接状态）
    for (const agent of state.agents) {
      for (const device of agent.connectedDevices ?? []) {
        const deviceId = String(device.deviceId ?? device.address ?? '')
        if (!deviceId) continue
        const existing = state.peripherals.find((p) => p.deviceId === deviceId)
        if (existing) {
          existing.connected = true
        } else {
          state.peripherals.unshift({
            deviceId,
            mac: String(device.address ?? deviceId),
            name: device.name != null ? String(device.name) : '',
            rssi: device.rssi != null ? Number(device.rssi) : null,
            serviceUuids: [],
            connected: true,
            lastSeenAt: new Date().toISOString(),
          })
        }
      }
    }
  } catch (error) {
    state.error = error instanceof Error ? error.message : 'Agent 会话加载失败'
  } finally {
    state.loading = false
  }
}

/** 监听 WebSocket events 通道实时事件（模块级注册一次，幂等） */
let subscribed = false
function ensureEventSubscription(): void {
  if (subscribed) return
  subscribed = true
  const { connect, subscribe } = useWebSocket()
  subscribe(appConfig.wsEventChannel, (frame) => {
    handleEvent(frame.body)
  })
  connect()
}

/** 在线 Agent 数量 */
const onlineCount = computed(() => state.agents.filter((item) => item.online).length)
/** 已连接蓝牙设备数量 */
const connectedCount = computed(() => state.peripherals.filter((item) => item.connected).length)
/** 「mac + service UUID」重复分组：同一组合对应多台设备时告警 */
const duplicates = computed(() => detectDuplicates(state.peripherals))
/** 蓝牙设备按信号强度降序排列（RSSI 越大越靠前，null 排最后），用于扫描页展示 */
const sortedPeripherals = computed(() =>
  [...state.peripherals].sort(
    (a, b) => (b.rssi ?? Number.NEGATIVE_INFINITY) - (a.rssi ?? Number.NEGATIVE_INFINITY),
  ),
)

export function useAgentStore() {
  return {
    state,
    onlineCount,
    connectedCount,
    duplicates,
    sortedPeripherals,
    loadAgents,
    ensureEventSubscription,
    handleEvent,
  }
}
